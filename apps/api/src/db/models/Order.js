import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Order = sequelize.define(
  'Order',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },

    status: {
      type: DataTypes.ENUM('pending', 'paid', 'cancelled', 'refunded', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    channel: {
      type: DataTypes.ENUM('storefront', 'pos', 'wholesale'),
      allowNull: false,
      defaultValue: 'storefront',
    },

    contact_email: { type: DataTypes.STRING(255), allowNull: false },
    contact_name: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    contact_phone: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },

    shipping_address: { type: DataTypes.JSON, allowNull: false },

    subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    discount_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    shipping_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    tax_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    // POS gratuity, separate from the goods total (Jira 8.2). Booked to Tips
    // Payable; the customer is charged total + tip_amount.
    tip_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'AUD' },

    discount_code_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    discount_code_snapshot: { type: DataTypes.JSON, allowNull: true, defaultValue: null },

    stripe_session_id: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    stripe_payment_intent_id: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    stripe_checkout_url: { type: DataTypes.TEXT, allowNull: true, defaultValue: null },

    idempotency_key: { type: DataTypes.STRING(255), allowNull: false },

    paid_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'orders',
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

export { Order };
