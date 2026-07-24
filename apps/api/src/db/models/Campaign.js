import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Campaign = sequelize.define(
  'Campaign',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    channel: { type: DataTypes.ENUM('email', 'sms'), allowNull: false },
    // Lifecycle: draft → (scheduled) → sending → sent | failed. `cancelled`
    // is a terminal state for a draft/scheduled campaign the user pulls.
    status: {
      type: DataTypes.ENUM('draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled'),
      allowNull: false,
      defaultValue: 'draft',
    },
    // Email only — required when channel='email' (validated by the schema).
    subject: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    // Email HTML body or SMS text. Supports {{name}}/{{email}} tokens.
    body: { type: DataTypes.TEXT, allowNull: true, defaultValue: null },
    // Target audience. Null = every subscribed customer in the workspace.
    segment_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    scheduled_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    // Counters maintained by the send worker as it fans out.
    recipients_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    sent_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    failed_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    tableName: 'campaigns',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { Campaign };
