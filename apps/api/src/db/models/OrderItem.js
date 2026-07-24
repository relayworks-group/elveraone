import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const OrderItem = sequelize.define(
  'OrderItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    order_id: { type: DataTypes.CHAR(26), allowNull: false },
    product_id: { type: DataTypes.CHAR(26), allowNull: true },
    variation_id: { type: DataTypes.CHAR(26), allowNull: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    sku: { type: DataTypes.STRING(64), allowNull: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    unit_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_status: {
      type: DataTypes.ENUM('taxable', 'gst_free', 'input_taxed'),
      allowNull: false,
      defaultValue: 'taxable',
    },
  },
  {
    tableName: 'order_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(item) {
        if (!item.id) item.id = generateId();
      },
    },
  },
);

export { OrderItem };
