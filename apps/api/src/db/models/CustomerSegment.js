import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const CustomerSegment = sequelize.define(
  'CustomerSegment',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.STRING(255), allowNull: true },
    color: { type: DataTypes.STRING(9), allowNull: true },
    type: {
      type: DataTypes.ENUM('criteria', 'static'),
      allowNull: false,
      defaultValue: 'criteria',
    },
    criteria: { type: DataTypes.JSON, allowNull: true },
    created_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'customer_segments',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { CustomerSegment };
