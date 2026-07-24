import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Workspace = sequelize.define(
  'Workspace',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    slug: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    plan: {
      type: DataTypes.ENUM('trial', 'beginner', 'advanced', 'expert'),
      allowNull: false,
      defaultValue: 'trial',
    },
    subscription_status: {
      type: DataTypes.ENUM(
        'trialing',
        'active',
        'past_due',
        'unpaid',
        'canceled',
        'incomplete',
        'incomplete_expired',
        'paused',
      ),
      allowNull: true,
      defaultValue: null,
    },
    current_period_end: { type: DataTypes.DATE, allowNull: true },
    trial_ends_at: { type: DataTypes.DATE, allowNull: true },

    stripe_customer_id: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    stripe_subscription_id: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    stripe_price_id: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },

    stripe_account_id: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    stripe_charges_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    stripe_details_submitted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    stripe_payouts_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    stripe_connect_onboarded_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },

    product_limit: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    user_limit: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    logo_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    tableName: 'workspaces',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(workspace) {
        if (!workspace.id) workspace.id = generateId();
      },
    },
  },
);

export { Workspace };
