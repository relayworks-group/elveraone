import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const PurchaseOrderItem = sequelize.define(
  'PurchaseOrderItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    purchase_order_id: { type: DataTypes.CHAR(26), allowNull: false },
    // Existing product, or a new inactive product the PO introduced.
    product_id: { type: DataTypes.CHAR(26), allowNull: true },
    product_name: { type: DataTypes.STRING(255), allowNull: false },
    sku: { type: DataTypes.STRING(120), allowNull: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    received_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    // GST-exclusive supplier cost.
    unit_cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    line_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
  },
  {
    tableName: 'purchase_order_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { PurchaseOrderItem };
