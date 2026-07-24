import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const InvoiceEvent = sequelize.define(
  'InvoiceEvent',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    invoice_id: { type: DataTypes.CHAR(26), allowNull: false },
    event_type: {
      type: DataTypes.ENUM('sent', 'resent', 'viewed', 'paid', 'voided'),
      allowNull: false,
    },
    actor_user_id: { type: DataTypes.CHAR(26), allowNull: true },
    payload: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: 'invoice_events',
    underscored: true,
    timestamps: false,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
        if (!row.created_at) row.created_at = new Date();
      },
    },
  },
);

export { InvoiceEvent };
