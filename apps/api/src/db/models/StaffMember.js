import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A payroll staff member (Epic 9.1). The sensitive fields — TFN, bank BSB, and
 * bank account number — are stored as AES-256-GCM ciphertext in the
 * `*_encrypted` TEXT columns; encryption/decryption happens in the service
 * layer (it needs the workspace id to derive the per-workspace key). Plaintext
 * never touches these columns or the logs.
 */
const StaffMember = sequelize.define(
  'StaffMember',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },

    // Identity
    first_name: { type: DataTypes.STRING(100), allowNull: false },
    last_name: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: true },
    phone: { type: DataTypes.STRING(40), allowNull: true },

    // Employment
    employment_type: {
      type: DataTypes.ENUM('full_time', 'part_time', 'casual'),
      allowNull: false,
      defaultValue: 'full_time',
    },
    pay_basis: {
      type: DataTypes.ENUM('hourly', 'salary'),
      allowNull: false,
      defaultValue: 'salary',
    },
    // Hourly rate (hourly basis) or annual salary (salary basis).
    pay_rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    // Standard hours per pay period, used to pre-fill draft pay run lines.
    standard_hours: { type: DataTypes.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },

    // Tax — ATO PAYG withholding scale (1 = no tax-free threshold,
    // 2 = tax-free threshold claimed, 3 = foreign resident, 4 = no TFN).
    tax_scale: {
      type: DataTypes.ENUM('1', '2', '3', '4'),
      allowNull: false,
      defaultValue: '2',
    },
    claims_tax_free_threshold: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    has_help_debt: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

    // Superannuation
    super_rate: { type: DataTypes.DECIMAL(5, 4), allowNull: false, defaultValue: 0.12 },
    super_fund_name: { type: DataTypes.STRING(255), allowNull: true },
    super_member_number: { type: DataTypes.STRING(100), allowNull: true },

    // Encrypted PII (ciphertext strings; see module note above)
    tfn_encrypted: { type: DataTypes.TEXT, allowNull: true },
    bank_bsb_encrypted: { type: DataTypes.TEXT, allowNull: true },
    bank_account_encrypted: { type: DataTypes.TEXT, allowNull: true },
    bank_account_name: { type: DataTypes.STRING(255), allowNull: true },

    start_date: { type: DataTypes.DATEONLY, allowNull: true },
    end_date: { type: DataTypes.DATEONLY, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: 'staff_members',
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

export { StaffMember };
