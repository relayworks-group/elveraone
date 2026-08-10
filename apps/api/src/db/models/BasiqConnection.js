import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A workspace's Basiq consent (Jira 6.3 / 6.4).
 *
 * `token_encrypted` is AES-256-GCM ciphertext from lib/crypto.js, keyed per
 * workspace. It must never be selected into an HTTP response or a log line —
 * the service projects `has_token` + the `token_last4` hint instead.
 */
const BasiqConnection = sequelize.define(
  'BasiqConnection',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    basiq_user_id: { type: DataTypes.STRING(255), allowNull: true },
    token_encrypted: { type: DataTypes.TEXT, allowNull: true },
    token_last4: { type: DataTypes.STRING(8), allowNull: true },
    token_expires_at: { type: DataTypes.DATE, allowNull: true },
    status: {
      type: DataTypes.ENUM('pending', 'active', 'expired', 'revoked', 'error'),
      allowNull: false,
      defaultValue: 'pending',
    },
    institution_names: { type: DataTypes.JSON, allowNull: true },
    consent_expires_at: { type: DataTypes.DATE, allowNull: true },
    last_synced_at: { type: DataTypes.DATE, allowNull: true },
    last_sync_cursor: { type: DataTypes.STRING(500), allowNull: true },
    error_message: { type: DataTypes.STRING(500), allowNull: true },
  },
  {
    tableName: 'basiq_connections',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { BasiqConnection };
