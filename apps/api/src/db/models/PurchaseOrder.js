import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const PurchaseOrder = sequelize.define(
  'PurchaseOrder',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    po_number: { type: DataTypes.STRING(64), allowNull: false },
    supplier_name: { type: DataTypes.STRING(255), allowNull: false },
    status: {
      type: DataTypes.ENUM('draft', 'ordered', 'partial', 'received', 'cancelled'),
      allowNull: false,
      defaultValue: 'draft',
    },
    order_date: { type: DataTypes.DATEONLY, allowNull: false },
    expected_date: { type: DataTypes.DATEONLY, allowNull: true },
    // Costs are GST-exclusive; tax_total is the input GST, total inclusive.
    subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    tax_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'AUD' },
    notes: { type: DataTypes.TEXT, allowNull: true },
    received_at: { type: DataTypes.DATE, allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'purchase_orders',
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

export { PurchaseOrder };
