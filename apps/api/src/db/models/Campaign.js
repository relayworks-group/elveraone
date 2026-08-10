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
    trigger: {
      type: DataTypes.ENUM(
        'manual',
        'all_customers',
        'new_customer',
        'first_order',
        'order_confirmation',
        'post_purchase',
        'abandoned_cart',
        'inactive',
      ),
      allowNull: false,
      defaultValue: 'manual',
    },
    status: {
      type: DataTypes.ENUM('draft', 'scheduled', 'sending', 'sent', 'paused', 'failed'),
      allowNull: false,
      defaultValue: 'draft',
    },
    // Null = all consented customers in the workspace. Otherwise points at
    // a customer_segments row (criteria or static), resolved at send time.
    segment_id: { type: DataTypes.CHAR(26), allowNull: true },
    subject: { type: DataTypes.STRING(255), allowNull: true },
    body: { type: DataTypes.TEXT, allowNull: false },
    scheduled_for: { type: DataTypes.DATE, allowNull: true },
    sent_at: { type: DataTypes.DATE, allowNull: true },
    // Counters maintained atomically by the send worker.
    recipients_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    sent_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    failed_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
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
