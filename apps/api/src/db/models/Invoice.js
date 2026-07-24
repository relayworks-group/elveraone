import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Invoice = sequelize.define(
  'Invoice',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: true },
    order_id: { type: DataTypes.CHAR(26), allowNull: true },
    invoice_number: { type: DataTypes.STRING(32), allowNull: false },
    status: {
      type: DataTypes.ENUM('draft', 'sent', 'paid', 'void'),
      allowNull: false,
      defaultValue: 'draft',
    },
    issue_date: { type: DataTypes.DATEONLY, allowNull: false },
    due_date: { type: DataTypes.DATEONLY, allowNull: true },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    amount_paid: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'AUD' },
    notes: { type: DataTypes.STRING(1000), allowNull: true },
    paid_at: { type: DataTypes.DATE(6), allowNull: true },
  },
  {
    tableName: 'invoices',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(invoice) {
        if (!invoice.id) invoice.id = generateId();
      },
    },
  },
);

export { Invoice };
