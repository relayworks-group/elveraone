import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const DiscountCode = sequelize.define(
  'DiscountCode',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    code: { type: DataTypes.STRING(64), allowNull: false },
    type: { type: DataTypes.ENUM('percentage', 'fixed'), allowNull: false },
    value: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    minimum_order: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    usage_limit: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    times_used: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: true, defaultValue: null },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    description: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
  },
  {
    tableName: 'discount_codes',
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

export { DiscountCode };
