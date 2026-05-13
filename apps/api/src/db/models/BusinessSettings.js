import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const BusinessSettings = sequelize.define(
  'BusinessSettings',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
      unique: true,
    },
    business_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    abn: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'AUD',
    },
    timezone: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'Australia/Sydney',
    },
    accounting_basis: {
      type: DataTypes.ENUM('accrual', 'cash'),
      allowNull: false,
      defaultValue: 'accrual',
    },
    is_gst_registered: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    has_staff: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    financial_year_start_month: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 7, // July (AU default)
    },
    default_invoice_due_days: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 14,
    },
  },
  {
    tableName: 'business_settings',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(settings) {
        if (!settings.id) settings.id = generateId();
      },
    },
  },
);

export { BusinessSettings };
