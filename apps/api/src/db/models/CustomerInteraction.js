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
      defaultValue: 'note',
    },
    subject: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    body: { type: DataTypes.TEXT, allowNull: true, defaultValue: null },
    // 'in' | 'out' — meaningful for email/sms/call; null for notes.
    direction: { type: DataTypes.STRING(10), allowNull: true, defaultValue: null },
    // The workspace user who logged this interaction (null for system-generated).
    created_by: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    occurred_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: 'customer_interactions',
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

export { CustomerInteraction };
