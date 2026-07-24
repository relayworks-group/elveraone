import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Customer = sequelize.define(
  'Customer',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false },
    phone: { type: DataTypes.STRING(64), allowNull: true },
    company: { type: DataTypes.STRING(255), allowNull: true },
    address: { type: DataTypes.JSON, allowNull: false, defaultValue: {} },
    city: { type: DataTypes.STRING(120), allowNull: true },
    segment: {
      type: DataTypes.ENUM('retail', 'wholesale'),
      allowNull: false,
      defaultValue: 'retail',
    },
    status: {
      type: DataTypes.ENUM('active', 'at_risk', 'churned'),
      allowNull: false,
      defaultValue: 'active',
    },
    tags: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    source: {
      type: DataTypes.ENUM('website', 'referral', 'social', 'advertising', 'pos', 'import', 'other'),
      allowNull: true,
    },
    notes: { type: DataTypes.TEXT, allowNull: true },
    last_contact_date: { type: DataTypes.DATEONLY, allowNull: true },
    marketing_consent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    marketing_consent_at: { type: DataTypes.DATE, allowNull: true },
    marketing_consent_source: { type: DataTypes.STRING(32), allowNull: true },
    // Opt-out timestamp (SMS STOP reply or email unsubscribe). Honoured by
    // campaign audience resolution regardless of marketing_consent.
    unsubscribed_at: { type: DataTypes.DATE, allowNull: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: true },
    email_verified_at: { type: DataTypes.DATE, allowNull: true },
    last_login_at: { type: DataTypes.DATE, allowNull: true },
    total_spent: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    orders_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    last_order_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'customers',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
        if (row.email) row.email = String(row.email).trim().toLowerCase();
      },
      beforeUpdate(row) {
        if (row.changed('email') && row.email) {
          row.email = String(row.email).trim().toLowerCase();
        }
      },
    },
  },
);

export { Customer };
