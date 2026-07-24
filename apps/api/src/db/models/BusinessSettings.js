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
      defaultValue: 7,
    },
    default_invoice_due_days: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 14,
    },
    business_address: { type: DataTypes.STRING(512), allowNull: true },
    business_phone: { type: DataTypes.STRING(64), allowNull: true },
    business_email: { type: DataTypes.STRING(255), allowNull: true },
    bank_account_name: { type: DataTypes.STRING(255), allowNull: true },
    bank_bsb: { type: DataTypes.STRING(16), allowNull: true },
    bank_account_number: { type: DataTypes.STRING(32), allowNull: true },
    bpay_biller_code: { type: DataTypes.STRING(16), allowNull: true },
    invoice_footer: { type: DataTypes.STRING(1000), allowNull: true },
    invoice_template: {
      type: DataTypes.ENUM('editorial', 'corporate', 'minimal', 'bold', 'sidebar', 'premium'),
      allowNull: false,
      defaultValue: 'editorial',
    },
    // Per-workspace SMS sender (Twilio alphanumeric id or +61 number).
    // Null → use the platform-wide TWILIO_SENDER_ID.
    sms_sender_id: { type: DataTypes.STRING(32), allowNull: true },
  },
  {
    tableName: 'business_settings',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(settings) {
        if (!settings.id) settings.id = generateId();
      },
      beforeUpsert(values) {
        if (values && !values.id) values.id = generateId();
      },
    },
  },
);

export { BusinessSettings };
