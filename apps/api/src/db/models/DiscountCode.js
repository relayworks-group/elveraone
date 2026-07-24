import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const DiscountCode = sequelize.define(
  'DiscountCode',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    code: { type: DataTypes.STRING(64), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    type: {
      type: DataTypes.ENUM('percentage', 'fixed', 'free_shipping', 'bogo', 'free_gift'),
      allowNull: false,
    },
    value: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    minimum_order: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    usage_limit: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    times_used: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    start_date: { type: DataTypes.DATEONLY, allowNull: true, defaultValue: null },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: true, defaultValue: null },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    description: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    customer_segment: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    eligible_customer_emails: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    applies_to: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'all' },
    scope_product_ids: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    scope_category_ids: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    scope_tags: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    gift_product_ids: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    gift_quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    combinable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    combine_mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'none' },
    excluded_code_ids: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
    trigger: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'manual' },
    per_customer_rule: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'unlimited' },
    per_customer_window_days: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    per_customer_window_orders: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    channels: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'discount_codes',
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

export { DiscountCode };
