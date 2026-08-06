'use strict';

/**
 * Bank accounts (Jira 6.1) — the merchant-facing bank feed.
 *
 * A bank account is NOT a ledger account. It is the feed we import statement
 * lines from; `chart_account_id` points at the 1xxx asset account in the chart
 * that reconciliation posts the bank leg into:
 *
 *   money in  → DR chart_account_id
 *   money out → CR chart_account_id
 *
 * `chart_account_id` is ON DELETE RESTRICT rather than CASCADE: a hard delete
 * of a chart account that still backs a live feed must fail loudly, never
 * silently drop a merchant's bank connection. (accountService.remove soft-
 * deletes, so it carries a matching service-level guard.)
 *
 * `connection_id` points at either basiq_connections or plaid_connections —
 * `provider` disambiguates. It carries no FK because MySQL cannot reference two
 * tables from one column; the owning service keeps it consistent.
 *
 * Soft-deletable so a disconnected feed keeps its imported history. NOTE the
 * reconnect trap this creates: the (workspace_id, provider, provider_account_id)
 * unique index still sees soft-deleted rows, so connect-finalise must look up
 * with { paranoid: false } and restore() rather than insert. Adding deleted_at
 * to the index does NOT help — MySQL exempts rows with a NULL indexed column
 * from a UNIQUE constraint, which would stop constraining live rows entirely.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bank_accounts', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      // The chart-of-accounts asset row this feed posts into. Validated as
      // type='asset' at the service layer — postInvoicePayment hard-requires it.
      chart_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'RESTRICT',
      },
      name: { type: Sequelize.STRING(255), allowNull: false },
      institution: { type: Sequelize.STRING(255), allowNull: true },
      // Display-only tail, e.g. '••••4321'. Never the full account number.
      masked_number: { type: Sequelize.STRING(64), allowNull: true },
      currency: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'AUD' },
      // 'basiq' | 'plaid' | NULL for a manually created account.
      provider: { type: Sequelize.STRING(20), allowNull: true },
      provider_account_id: { type: Sequelize.STRING(255), allowNull: true },
      // Polymorphic → basiq_connections.id | plaid_connections.id. No FK.
      connection_id: { type: Sequelize.CHAR(26), allowNull: true },
      current_balance: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      last_synced_at: { type: Sequelize.DATE, allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    // Idempotent provider upserts. Manual accounts (provider NULL) are NOT
    // constrained by this — MySQL exempts NULLs — which is intended: a merchant
    // may keep several manual feeds.
    await queryInterface.addIndex(
      'bank_accounts',
      ['workspace_id', 'provider', 'provider_account_id'],
      { unique: true, name: 'bank_accounts_workspace_provider_account_uniq' },
    );
    await queryInterface.addIndex('bank_accounts', ['workspace_id', 'is_active', 'created_at'], {
      name: 'bank_accounts_workspace_active_idx',
    });
    await queryInterface.addIndex('bank_accounts', ['workspace_id', 'connection_id'], {
      name: 'bank_accounts_workspace_connection_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('bank_accounts');
  },
};
