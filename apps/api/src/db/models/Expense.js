import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Expense = sequelize.define(
  'Expense',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    payee: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: true },
    category: { type: DataTypes.STRING(64), allowNull: true },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    // GST-inclusive amount paid. The posting service backs the GST out.
    total: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    gst_free: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Expense bucket (5xxx). Null → posting defaults to Operating Expenses.
    account_id: { type: DataTypes.CHAR(26), allowNull: true },
    // Funding account (Bank when paid, Accounts Payable when a bill). Null →
    // posting defaults to Cash at Bank.
    paid_from_account_id: { type: DataTypes.CHAR(26), allowNull: true },
    attachments: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    reference: { type: DataTypes.STRING(255), allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'expenses',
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

export { Expense };
