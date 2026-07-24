import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const OrderItem = sequelize.define(
  'OrderItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    order_id: { type: DataTypes.CHAR(26), allowNull: false },
    product_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },

    variation_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    variation_name: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },

    product_name: { type: DataTypes.STRING(255), allowNull: false },
    product_sku: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    image_url: { type: DataTypes.STRING(1024), allowNull: true, defaultValue: null },

    qty: { type: DataTypes.INTEGER, allowNull: false },
    unit_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },

    cost_price_snapshot: { type: DataTypes.DECIMAL(12, 2), allowNull: true, defaultValue: null },
    line_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    tax_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: true, defaultValue: null },
  },
  {
    tableName: 'order_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { OrderItem };
