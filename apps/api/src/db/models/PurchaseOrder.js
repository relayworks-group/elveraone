import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const PurchaseOrder = sequelize.define(
  'PurchaseOrder',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    vendor_name: { type: DataTypes.STRING(255), allowNull: false },
    po_number: { type: DataTypes.STRING(32), allowNull: false },
    status: {
      type: DataTypes.ENUM('draft', 'ordered', 'partially_received', 'received', 'cancelled'),
      allowNull: false,
      defaultValue: 'draft',
    },
    order_date: { type: DataTypes.DATEONLY, allowNull: true },
    expected_date: { type: DataTypes.DATEONLY, allowNull: true },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.STRING(1000), allowNull: true },
    received_at: { type: DataTypes.DATE(6), allowNull: true },
  },
  {
    tableName: 'purchase_orders',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(po) {
        if (!po.id) po.id = generateId();
      },
    },
  },
);

export { PurchaseOrder };
