import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A superannuation contribution accrued for a staff member (Epic 9.5). Accrued
 * automatically when a pay run is processed, then marked paid when remitted to
 * the fund (posts Dr Super Payable / Cr Bank).
 */
const SuperContribution = sequelize.define(
  'SuperContribution',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    staff_member_id: { type: DataTypes.CHAR(26), allowNull: false },
    // Pay run that generated this accrual (NULL for a manually created contribution).
    payrun_id: { type: DataTypes.CHAR(26), allowNull: true },
    // Super quarter label, e.g. "2026-Q1".
    quarter: { type: DataTypes.STRING(10), allowNull: true },
    period_start: { type: DataTypes.DATEONLY, allowNull: true },
    period_end: { type: DataTypes.DATEONLY, allowNull: true },
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    fund_name: { type: DataTypes.STRING(255), allowNull: true },
    status: {
      type: DataTypes.ENUM('accrued', 'paid'),
      allowNull: false,
      defaultValue: 'accrued',
    },
    paid_date: { type: DataTypes.DATEONLY, allowNull: true },
    journal_entry_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'super_contributions',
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

export { SuperContribution };
