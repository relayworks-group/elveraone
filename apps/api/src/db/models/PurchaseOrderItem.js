import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const PurchaseOrderItem = sequelize.define(
  'PurchaseOrderItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    purchase_order_id: { type: DataTypes.CHAR(26), allowNull: false },
    product_id: { type: DataTypes.CHAR(26), allowNull: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    sku: { type: DataTypes.STRING(64), allowNull: true },
    quantity_ordered: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    quantity_received: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    unit_cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  },
  {
    tableName: 'purchase_order_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(item) {
        if (!item.id) item.id = generateId();
      },
    },
  },
);

export { PurchaseOrderItem };
