import { randomBytes } from 'node:crypto';
import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Invoice = sequelize.define(
  'Invoice',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    // Set when the invoice was raised from an order (POS sale, Jira 8.1).
    order_id: { type: DataTypes.CHAR(26), allowNull: true },
    invoice_number: { type: DataTypes.STRING(64), allowNull: false },
    customer_name: { type: DataTypes.STRING(255), allowNull: false },
    customer_email: { type: DataTypes.STRING(255), allowNull: true },
    customer_address: { type: DataTypes.STRING(512), allowNull: true },
    issue_date: { type: DataTypes.DATEONLY, allowNull: false },
    due_date: { type: DataTypes.DATEONLY, allowNull: true },
    terms: { type: DataTypes.STRING(64), allowNull: true },
    status: {
      type: DataTypes.ENUM('draft', 'approved', 'sent', 'partial', 'paid', 'overdue', 'void'),
      allowNull: false,
      defaultValue: 'draft',
    },
    subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    gst_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    paid_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    bank_account_id: { type: DataTypes.CHAR(26), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    attachments: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    sent_at: { type: DataTypes.DATE, allowNull: true },
    last_sent_to: { type: DataTypes.STRING(255), allowNull: true },
    sent_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    pay_token: { type: DataTypes.CHAR(32), allowNull: true, unique: true },
  },
  {
    tableName: 'invoices',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
        if (!row.pay_token) row.pay_token = randomBytes(16).toString('hex');
      },
    },
  },
);

export { Invoice };
