import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

// One row per (campaign, customer). The UNIQUE (campaign_id, customer_id)
// constraint makes fan-out idempotent — re-running a campaign or retrying
// the prepare job never double-sends to the same customer.
const CampaignSend = sequelize.define(
  'CampaignSend',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    campaign_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: true },
    channel: { type: DataTypes.ENUM('email', 'sms'), allowNull: false },
    // The address actually dispatched to — email or E.164 phone.
    recipient: { type: DataTypes.STRING(255), allowNull: false },
    // 'sending' is an in-flight claim: a deliver job has atomically taken the
    // row (pending → sending) and is calling the provider. Prevents a second
    // job from dispatching the same recipient.
    status: {
      type: DataTypes.ENUM('pending', 'sending', 'sent', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    provider_message_id: { type: DataTypes.STRING(255), allowNull: true },
    error: { type: DataTypes.STRING(500), allowNull: true },
    attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    sent_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'campaign_sends',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { CampaignSend };
