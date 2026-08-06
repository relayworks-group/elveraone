'use strict';

/**
 * Imported transactions (Jira 6.5 / 6.7) — raw statement lines from the feed.
 *
 * SIGN CONVENTION: `amount` is SIGNED — positive is money INTO the account,
 * negative is money OUT. This is deliberately the double-entry input itself:
 *
 *   amount > 0  →  DR bank_accounts.chart_account_id
 *   amount < 0  →  CR bank_accounts.chart_account_id
 *
 * A direction ENUM alongside a non-negative magnitude would admit illegal
 * states (direction='money_in' with amount=-5); one signed column cannot be
 * internally inconsistent. It also makes SUM(amount) the period net movement
 * and SUM over unmatched rows the un-reconciled variance, both single-scan.
 * Providers disagree on sign (Basiq: negative = money out; Plaid: POSITIVE =
 * money out) — the per-provider mapper normalises to this convention so nothing
 * downstream ever thinks about provider semantics.
 *
 * `external_id` is NOT NULL and unique per bank account. This is load-bearing:
 * MySQL exempts rows with a NULL indexed column from a UNIQUE constraint, so a
 * nullable external_id would silently disable dedup and every re-sync would
 * duplicate the whole window. Where a provider payload carries no stable id the
 * mapper synthesises a deterministic hash of (date, amount, description).
 *
 * NOT soft-deletable — a soft-deleted row would permanently block re-import
 * through that same unique index, and there is no GL trail worth keeping on an
 * unmatched line (a matched one is protected by a service-level delete guard).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('imported_transactions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      bank_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'bank_accounts', key: 'id' },
        onDelete: 'CASCADE',
      },
      // Provider's stable line id, or a deterministic hash when it has none.
      external_id: { type: Sequelize.STRING(255), allowNull: false },
      date: { type: Sequelize.DATEONLY, allowNull: false },
      posted_at: { type: Sequelize.DATE, allowNull: true },
      description: { type: Sequelize.STRING(500), allowNull: true },
      merchant_name: { type: Sequelize.STRING(255), allowNull: true },
      // Signed — see the header. Same precision as journal_entries.debit/credit
      // so there is no drift on the round trip through the ledger.
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      balance: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      status: {
        type: Sequelize.ENUM('unmatched', 'matched', 'ignored'),
        allowNull: false,
        defaultValue: 'unmatched',
      },
      // Untouched provider payload, kept for support and for re-mapping if a
      // mapper bug is found after import.
      raw: { type: Sequelize.JSON, allowNull: true },
      // Rules-engine suggestion (auto_apply=false). Cleared on match.
      suggested_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'SET NULL',
      },
      // FK added in 20260806000050, once reconciliation_rules exists.
      suggested_rule_id: { type: Sequelize.CHAR(26), allowNull: true },
      // What this line was reconciled against: 'account' | 'invoice' | 'expense'.
      matched_reference_type: { type: Sequelize.STRING(20), allowNull: true },
      matched_reference_id: { type: Sequelize.CHAR(26), allowNull: true },
      // The journal the match produced — or, for an expense that was already
      // correctly funded, the expense's own journal (link-only, no new posting).
      matched_journal_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'journals', key: 'id' },
        onDelete: 'SET NULL',
      },
      matched_at: { type: Sequelize.DATE, allowNull: true },
      matched_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // The dedup guard. bulkCreate({ ignoreDuplicates: true }) leans on this.
    await queryInterface.addIndex('imported_transactions', ['bank_account_id', 'external_id'], {
      unique: true,
      name: 'imported_transactions_account_external_uniq',
    });
    // The reconcile screen's filter shape.
    await queryInterface.addIndex(
      'imported_transactions',
      ['workspace_id', 'bank_account_id', 'status', 'date'],
      { name: 'imported_transactions_feed_idx' },
    );
    // Keyset pagination order (date DESC, id DESC).
    await queryInterface.addIndex('imported_transactions', ['workspace_id', 'date', 'id'], {
      name: 'imported_transactions_page_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('imported_transactions');
  },
};
