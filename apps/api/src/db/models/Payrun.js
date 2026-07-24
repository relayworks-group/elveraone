import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A pay run (Epic 9.2/9.3/9.4) — a batch of staff payments for one pay period.
 * Lifecycle: draft → processed (tax/super/net calculated + wages journal posted)
 * → paid (bank-leg journal posted). Totals are denormalised from the line items.
 */
const Payrun = sequelize.define(
  'Payrun',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    payrun_number: { type: DataTypes.STRING(32), allowNull: false },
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
    total_gross: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total_tax: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total_super: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total_net: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    // Wages journal (posted on process) and bank-leg journal (posted on mark-paid).
    journal_entry_id: { type: DataTypes.CHAR(26), allowNull: true },
    paid_journal_entry_id: { type: DataTypes.CHAR(26), allowNull: true },
    processed_at: { type: DataTypes.DATE(6), allowNull: true },
    paid_at: { type: DataTypes.DATE(6), allowNull: true },
    created_by: { type: DataTypes.CHAR(26), allowNull: true },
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
