import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Expense = sequelize.define(
  'Expense',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    vendor_name: { type: DataTypes.STRING(255), allowNull: true },
    category_account_id: { type: DataTypes.CHAR(26), allowNull: true },
    payment_account_id: { type: DataTypes.CHAR(26), allowNull: true },
    expense_date: { type: DataTypes.DATEONLY, allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: true },
    reference: { type: DataTypes.STRING(100), allowNull: true },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_status: {
      type: DataTypes.ENUM('taxable', 'gst_free', 'input_taxed'),
      allowNull: false,
      defaultValue: 'taxable',
    },
    status: {
      type: DataTypes.ENUM('unpaid', 'paid'),
      allowNull: false,
      defaultValue: 'unpaid',
    },
    paid_at: { type: DataTypes.DATE(6), allowNull: true },
    attachments: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    journal_entry_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'expenses',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(expense) {
        if (!expense.id) expense.id = generateId();
      },
    },
  },
);

export { Expense };
