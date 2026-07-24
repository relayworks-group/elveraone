import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Order = sequelize.define(
  'Order',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: true },
    order_number: { type: DataTypes.STRING(32), allowNull: false },
    channel: {
      type: DataTypes.ENUM('storefront', 'pos'),
      allowNull: false,
      defaultValue: 'storefront',
    },
    status: {
      type: DataTypes.ENUM('pending', 'paid', 'cancelled', 'refunded'),
      allowNull: false,
      defaultValue: 'pending',
    },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    shipping_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    discount_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: 'AUD' },
    payment_method: { type: DataTypes.STRING(32), allowNull: true },
    paid_at: { type: DataTypes.DATE(6), allowNull: true },
    notes: { type: DataTypes.STRING(1000), allowNull: true },
  },
  {
    tableName: 'orders',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(order) {
        if (!order.id) order.id = generateId();
      },
    },
  },
);

export { Order };
