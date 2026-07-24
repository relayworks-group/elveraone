import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const CustomerInteraction = sequelize.define(
  'CustomerInteraction',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: false },
    type: {
      type: DataTypes.ENUM('note', 'email', 'sms', 'call'),
      allowNull: false,
    },
    direction: {
      type: DataTypes.ENUM('inbound', 'outbound', 'internal'),
      allowNull: false,
      defaultValue: 'outbound',
    },
    subject: { type: DataTypes.STRING(255), allowNull: true },
    body: { type: DataTypes.TEXT, allowNull: true },
    channel_metadata: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    recorded_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
    occurred_at: { type: DataTypes.DATE, allowNull: false },
  },
  {
    tableName: 'customer_interactions',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
        if (!row.occurred_at) row.occurred_at = new Date();
      },
    },
  },
);

export { CustomerInteraction };
