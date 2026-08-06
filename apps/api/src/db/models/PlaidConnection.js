import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A linked Plaid Item (Jira 6.6) — non-AU feeds, behind PLAID_ENABLED.
 *
 * Unlike Basiq's short-lived server token, Plaid's access token is long-lived
 * and is the only way back to the Item, so `access_token_encrypted` is
 * load-bearing. Same per-workspace AES-256-GCM key as everything else.
 */
const PlaidConnection = sequelize.define(
  'PlaidConnection',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    plaid_item_id: { type: DataTypes.STRING(255), allowNull: false },
    access_token_encrypted: { type: DataTypes.TEXT, allowNull: true },
    access_token_last4: { type: DataTypes.STRING(8), allowNull: true },
    institution_id: { type: DataTypes.STRING(255), allowNull: true },
    institution_name: { type: DataTypes.STRING(255), allowNull: true },
    status: {
      type: DataTypes.ENUM('pending', 'active', 'expired', 'revoked', 'error'),
      allowNull: false,
      defaultValue: 'pending',
    },
    // Opaque /transactions/sync watermark. Never parse it.
    sync_cursor: { type: DataTypes.STRING(500), allowNull: true },
    last_synced_at: { type: DataTypes.DATE, allowNull: true },
    error_message: { type: DataTypes.STRING(500), allowNull: true },
  },
  {
    tableName: 'plaid_connections',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { PlaidConnection };
