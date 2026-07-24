import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const StaffMember = sequelize.define(
  'StaffMember',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: true },
    phone: { type: DataTypes.STRING(64), allowNull: true },
    job_title: { type: DataTypes.STRING(120), allowNull: true },
    pay_basis: { type: DataTypes.ENUM('salary', 'hourly'), allowNull: false, defaultValue: 'salary' },
    pay_rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    standard_hours: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    pay_frequency: {
      type: DataTypes.ENUM('weekly', 'fortnightly', 'monthly'),
      allowNull: false,
      defaultValue: 'fortnightly',
    },
    super_fund_name: { type: DataTypes.STRING(120), allowNull: true },
    super_member_number: { type: DataTypes.STRING(64), allowNull: true },
    super_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
    start_date: { type: DataTypes.DATEONLY, allowNull: true },
    status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    // Running leave balances in hours; accrue when a pay run is processed.
    annual_leave_balance: { type: DataTypes.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },
    sick_leave_balance: { type: DataTypes.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },
    // Encrypted PII — never returned in full by the API (masked hints below).
    tfn_encrypted: { type: DataTypes.TEXT, allowNull: true },
    tfn_last3: { type: DataTypes.STRING(3), allowNull: true },
    bank_bsb_encrypted: { type: DataTypes.TEXT, allowNull: true },
    bank_bsb_last3: { type: DataTypes.STRING(3), allowNull: true },
    bank_account_encrypted: { type: DataTypes.TEXT, allowNull: true },
    bank_account_last4: { type: DataTypes.STRING(4), allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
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
