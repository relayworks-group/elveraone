'use strict';

/**
 * Basiq connections (Jira 6.3 / 6.4) — one row per workspace consent.
 *
 * Basiq's model: we create a Basiq *user* for the workspace, hand the merchant
 * a single-use consent URL, and thereafter read accounts and transactions under
 * that user id. `basiq_user_id` is the durable handle; the SERVER_ACCESS token
 * is short-lived and refetched by the client, but we persist the last one
 * encrypted so the encrypted-token path is exercised end to end (story 6.2).
 *
 * `token_encrypted` holds AES-256-GCM ciphertext from src/lib/crypto.js —
 * 'v1.<iv>.<tag>.<ct>', keyed per workspace via HKDF. `token_last4` is the
 * plaintext tail so the UI can show a masked hint without decrypting, mirroring
 * staff_members.tfn_last3. The plaintext token NEVER leaves the server and
 * never appears in a log line or an HTTP response.
 *
 * Not soft-deletable: disconnecting sets status='revoked' so the audit trail
 * and the imported_transactions → journals chain survive.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('basiq_connections', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      // Basiq's user id for this workspace. Null between row creation and the
      // first successful createUser call.
      basiq_user_id: { type: Sequelize.STRING(255), allowNull: true },
      token_encrypted: { type: Sequelize.TEXT, allowNull: true },
      token_last4: { type: Sequelize.STRING(8), allowNull: true },
      token_expires_at: { type: Sequelize.DATE, allowNull: true },
      status: {
        type: Sequelize.ENUM('pending', 'active', 'expired', 'revoked', 'error'),
        allowNull: false,
        defaultValue: 'pending',
      },
      // Denormalised institution names so the connections list renders without
      // a provider round-trip.
      institution_names: { type: Sequelize.JSON, allowNull: true },
      consent_expires_at: { type: Sequelize.DATE, allowNull: true },
      last_synced_at: { type: Sequelize.DATE, allowNull: true },
      last_sync_cursor: { type: Sequelize.STRING(500), allowNull: true },
      // Truncated provider error for the UI. Never contains a token.
      error_message: { type: Sequelize.STRING(500), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('basiq_connections', ['workspace_id', 'basiq_user_id'], {
      unique: true,
      name: 'basiq_connections_workspace_user_uniq',
    });
    await queryInterface.addIndex('basiq_connections', ['workspace_id', 'status'], {
      name: 'basiq_connections_workspace_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('basiq_connections');
  },
};
