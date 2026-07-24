import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Customer = sequelize.define(
  'Customer',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    // Email is optional (walk-in / phone-only customers exist) but, when
    // present, is normalised to lowercase server-side and unique per
    // workspace so imports and repeat orders reconcile to one record.
    email: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    name: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    phone: { type: DataTypes.STRING(32), allowNull: true, defaultValue: null },
    company: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    billing_address: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    shipping_address: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    tags: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    notes: { type: DataTypes.TEXT, allowNull: true, defaultValue: null },
    // Derived fields — maintained by the order/checkout webhook when EPIC 4
    // (Cart, Checkout, Stripe) lands. Until then they stay at 0 and are not
    // computed live. Exposed read-only by the API.
    total_spent: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    orders_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    // Marketing opt-out timestamps, per channel. `unsubscribed_at` gates
    // email marketing; `sms_unsubscribed_at` gates SMS (set by the Twilio
    // STOP webhook). Transactional email is never gated by these.
    unsubscribed_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    sms_unsubscribed_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'customers',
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

export { Customer };
