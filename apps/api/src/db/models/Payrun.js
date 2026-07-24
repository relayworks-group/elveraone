import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Payrun = sequelize.define(
  'Payrun',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    pay_number: { type: DataTypes.STRING(64), allowNull: false },
    period_start: { type: DataTypes.DATEONLY, allowNull: false },
    period_end: { type: DataTypes.DATEONLY, allowNull: false },
    payment_date: { type: DataTypes.DATEONLY, allowNull: false },
    pay_frequency: {
      type: DataTypes.ENUM('weekly', 'fortnightly', 'monthly'),
      allowNull: false,
      defaultValue: 'fortnightly',
    },
    status: {
      type: DataTypes.ENUM('draft', 'processed', 'paid'),
      allowNull: false,
      defaultValue: 'draft',
    },
    gross_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    tax_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    super_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    net_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
    // Single Touch Payroll lodgement state. 'pending' once processed, 'lodged'
    // once finalised (marked paid) or explicitly lodged.
    stp_status: {
      type: DataTypes.ENUM('not_lodged', 'pending', 'lodged'),
      allowNull: false,
      defaultValue: 'not_lodged',
    },
    stp_lodged_at: { type: DataTypes.DATE, allowNull: true },
    processed_at: { type: DataTypes.DATE, allowNull: true },
    paid_at: { type: DataTypes.DATE, allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'payruns',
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

export { Payrun };
