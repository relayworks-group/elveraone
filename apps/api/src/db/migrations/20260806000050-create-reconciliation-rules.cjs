'use strict';

/**
 * Reconciliation rules (Jira 6.9) — "when a line looks like X, code it to Y".
 *
 * Rules are evaluated in priority order, lowest number first, FIRST MATCH WINS.
 * The evaluation index carries `id` as a trailing column so ties are
 * deterministic: two priority-100 rules always resolve to the older one (ULIDs
 * are monotonic). Without that, auto-apply would be nondeterministic across
 * runs — the same statement line could post to different accounts.
 *
 * `auto_apply = false` (the default) only writes a suggestion onto the
 * transaction; the merchant still confirms. `auto_apply = true` posts the
 * journal unattended from the sync worker, which is why deleting a rule is
 * admin-tier while creating one is member-tier.
 *
 * `action_account_id` is ON DELETE RESTRICT — a rule pointing at a deleted
 * account would fail at post time inside a worker, where nobody sees it.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('reconciliation_rules', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(255), allowNull: false },
      // Lower runs first. Ties broken by id (see the eval index).
      priority: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 100 },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      // NULL = applies to every feed in the workspace.
      bank_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'bank_accounts', key: 'id' },
        onDelete: 'CASCADE',
      },

      // ── Matcher ──
      // Case-insensitive substring over description + merchant_name.
      match_description_contains: { type: Sequelize.STRING(255), allowNull: true },
      match_direction: {
        type: Sequelize.ENUM('money_in', 'money_out', 'any'),
        allowNull: false,
        defaultValue: 'any',
      },
      // All amount comparisons run on ABS(amount) in integer cents — direction
      // is already covered by match_direction.
      match_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      match_amount_min: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      match_amount_max: { type: Sequelize.DECIMAL(14, 2), allowNull: true },

      // ── Action ──
      action_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'RESTRICT',
      },
      // 'inclusive' backs GST out of the line (matching how expenses default);
      // 'free' posts the gross with no GST split.
      gst_treatment: {
        type: Sequelize.ENUM('inclusive', 'free'),
        allowNull: false,
        defaultValue: 'inclusive',
      },
      auto_apply: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    // Drives listActive(): WHERE workspace + is_active ORDER BY priority, id.
    await queryInterface.addIndex(
      'reconciliation_rules',
      ['workspace_id', 'is_active', 'priority', 'id'],
      { name: 'reconciliation_rules_workspace_eval_idx' },
    );

    // Deferred from 20260806000040 — reconciliation_rules did not exist yet.
    await queryInterface.addConstraint('imported_transactions', {
      fields: ['suggested_rule_id'],
      type: 'foreign key',
      name: 'imported_transactions_suggested_rule_fk',
      references: { table: 'reconciliation_rules', field: 'id' },
      onDelete: 'SET NULL',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint(
      'imported_transactions',
      'imported_transactions_suggested_rule_fk',
    );
    await queryInterface.dropTable('reconciliation_rules');
  },
};
