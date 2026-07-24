import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const PayrunItem = sequelize.define(
  'PayrunItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    payrun_id: { type: DataTypes.CHAR(26), allowNull: false },
    staff_id: { type: DataTypes.CHAR(26), allowNull: true },
    staff_name: { type: DataTypes.STRING(255), allowNull: false },
    hours: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    gross: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    tax: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    super_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    net: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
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
