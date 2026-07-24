'use strict';

/**
 * Bring the existing `accounts` table up to the schema the new
 * posting service needs.
 *
 * An earlier scaffold migration (`20260508000001-create-accounts`)
 * created the table but the surrounding accounting subsystem never
 * shipped. The columns it picked don't match what the lazy chart-
 * seeder and posting service need:
 *
 *   - We address built-in accounts by stable `system_key` (e.g.
 *     `sales_income`), not by the legacy `is_system` boolean — the
 *     latter says "you can't delete me" but doesn't say WHICH built-
 *     in account a row represents.
 *   - The ENUM used `revenue`; AU accountants overwhelmingly use
 *     `income` in their charts. Rename for consistency with the
 *     default chart and Xero conventions.
 *   - The table is paranoid in the model (we never hard-delete a
 *     posted-to account because journal entries reference it), so we
 *     need a `deleted_at` column.
 *
 * Forward-only. The table is empty in every known environment when
 * this lands (the old migration created the scaffold but nothing
 * populated it), so the ENUM rewrite is safe.
 *
 * Also cleans up a leftover duplicate index from a prior failed
 * attempt at this migration that errored partway through. Wrapped in
 * a try/catch so a fresh DB (where the duplicate doesn't exist)
 * doesn't fail.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // ── Clean up a stray index from a previously-failed run ──
    // The earlier attempt at this migration added a duplicate of the
    // legacy `accounts_workspace_code_unique` index under a slightly
    // different name. Drop it if present so the schema stays tidy.
    try {
      await queryInterface.removeIndex('accounts', 'accounts_workspace_code_uniq');
    } catch (err) {
      // Index didn't exist — fresh DB. Move on.
      if (!/doesn't exist|check that column/i.test(String(err?.message || ''))) throw err;
    }

    // ── Add the new columns ──
    await queryInterface.addColumn('accounts', 'system_key', {
      type: Sequelize.STRING(48),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('accounts', 'deleted_at', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    // ── Migrate the ENUM: `revenue` → `income` ──
    // Three-step rename so any pre-existing rows can be transitioned
    // without violating the ENUM domain.
    await queryInterface.changeColumn('accounts', 'type', {
      type: Sequelize.ENUM('asset', 'liability', 'equity', 'revenue', 'income', 'expense'),
      allowNull: false,
    });
    await queryInterface.sequelize.query("UPDATE accounts SET type = 'income' WHERE type = 'revenue'");
    await queryInterface.changeColumn('accounts', 'type', {
      type: Sequelize.ENUM('asset', 'liability', 'equity', 'income', 'expense'),
      allowNull: false,
    });

    // ── New index for system-account resolution ──
    await queryInterface.addIndex('accounts', ['workspace_id', 'system_key'], {
      unique: true,
      name: 'accounts_workspace_system_key_uniq',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('accounts', 'accounts_workspace_system_key_uniq');
    await queryInterface.removeColumn('accounts', 'system_key');
    await queryInterface.removeColumn('accounts', 'deleted_at');
    // Reverse the ENUM rename. Mirror of the up's three-step.
    await queryInterface.changeColumn('accounts', 'type', {
      type: queryInterface.sequelize.Sequelize.ENUM(
        'asset',
        'liability',
        'equity',
        'income',
        'revenue',
        'expense',
      ),
      allowNull: false,
    });
    await queryInterface.sequelize.query("UPDATE accounts SET type = 'revenue' WHERE type = 'income'");
    await queryInterface.changeColumn('accounts', 'type', {
      type: queryInterface.sequelize.Sequelize.ENUM(
        'asset',
        'liability',
        'equity',
        'revenue',
        'expense',
      ),
      allowNull: false,
    });
  },
};
