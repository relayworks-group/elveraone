import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const InvoicePayment = sequelize.define(
  'InvoicePayment',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    invoice_id: { type: DataTypes.CHAR(26), allowNull: false },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    payment_date: { type: DataTypes.DATEONLY, allowNull: false },
    bank_account_id: { type: DataTypes.CHAR(26), allowNull: false },
    payment_method: { type: DataTypes.STRING(32), allowNull: true },
    reference: { type: DataTypes.STRING(255), allowNull: true },
    note: { type: DataTypes.TEXT, allowNull: true },
    journal_id: { type: DataTypes.CHAR(26), allowNull: true },
    recorded_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'invoice_payments',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { InvoicePayment };
