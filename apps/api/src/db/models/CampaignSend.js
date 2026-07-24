import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

// One row per (campaign, customer). The unique index on
// [campaign_id, customer_id] makes the send worker idempotent: replaying a
// campaign job never double-sends or double-counts.
const CampaignSend = sequelize.define(
  'CampaignSend',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    campaign_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: false },
    channel: { type: DataTypes.ENUM('email', 'sms'), allowNull: false },
    // queued → sent (provider accepted) → delivered (webhook, future).
    // failed = provider rejected; skipped = unsubscribed / no address.
    status: {
      type: DataTypes.ENUM('queued', 'sent', 'delivered', 'failed', 'skipped'),
      allowNull: false,
      defaultValue: 'queued',
    },
    provider_message_id: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    error: { type: DataTypes.STRING(500), allowNull: true, defaultValue: null },
    sent_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'campaign_sends',
    underscored: true,
    timestamps: true,
    paranoid: false,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { CampaignSend };
