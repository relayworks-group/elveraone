'use strict';

/**
 * Plaid connections (Jira 6.6) — the non-AU bank feed, feature-flagged off.
 *
 * Same shape as basiq_connections, different provider vocabulary: Plaid issues
 * a long-lived *access token* per linked Item rather than a short server token,
 * so `access_token_encrypted` is load-bearing here in a way Basiq's is not.
 * Encrypted with the same per-workspace AES-256-GCM key (src/lib/crypto.js).
 *
 * `sync_cursor` is Plaid's /transactions/sync cursor — an opaque watermark that
 * replaces date-window paging on the incremental path.
 *
 * Shipped now, behind PLAID_ENABLED, so turning the feature on later is a config
 * change rather than a migration.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('plaid_connections', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      plaid_item_id: { type: Sequelize.STRING(255), allowNull: false },
      access_token_encrypted: { type: Sequelize.TEXT, allowNull: true },
      access_token_last4: { type: Sequelize.STRING(8), allowNull: true },
      institution_id: { type: Sequelize.STRING(255), allowNull: true },
      institution_name: { type: Sequelize.STRING(255), allowNull: true },
      status: {
        type: Sequelize.ENUM('pending', 'active', 'expired', 'revoked', 'error'),
        allowNull: false,
        defaultValue: 'pending',
      },
      // Plaid /transactions/sync watermark. Opaque; never parse it.
      sync_cursor: { type: Sequelize.STRING(500), allowNull: true },
      last_synced_at: { type: Sequelize.DATE, allowNull: true },
      error_message: { type: Sequelize.STRING(500), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('plaid_connections', ['workspace_id', 'plaid_item_id'], {
      unique: true,
      name: 'plaid_connections_workspace_item_uniq',
    });
    await queryInterface.addIndex('plaid_connections', ['workspace_id', 'status'], {
      name: 'plaid_connections_workspace_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('plaid_connections');
  },
};
