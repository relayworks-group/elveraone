import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const SuperContribution = sequelize.define(
  'SuperContribution',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    fund_name: { type: DataTypes.STRING(120), allowNull: false },
    quarter: { type: DataTypes.STRING(20), allowNull: true },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    due_date: { type: DataTypes.DATEONLY, allowNull: true },
    status: { type: DataTypes.ENUM('accrued', 'paid'), allowNull: false, defaultValue: 'accrued' },
    paid_date: { type: DataTypes.DATEONLY, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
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
