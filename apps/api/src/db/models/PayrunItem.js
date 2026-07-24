import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * One pay run line — a single staff member's pay for the period (Epic 9.2).
 * Non-paranoid: lines live and die with their parent pay run. Carries
 * `workspace_id` so workspace-scoped queries avoid a JOIN through payruns.
 */
const PayrunItem = sequelize.define(
  'PayrunItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    payrun_id: { type: DataTypes.CHAR(26), allowNull: false },
    staff_member_id: { type: DataTypes.CHAR(26), allowNull: false },
    hours: { type: DataTypes.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },
    gross: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    tax: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    super_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    net: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.STRING(500), allowNull: true },
  },
  {
    tableName: 'payrun_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { PayrunItem };
