import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';

const CustomerSegmentMember = sequelize.define(
  'CustomerSegmentMember',
  {
    segment_id: { type: DataTypes.CHAR(26), primaryKey: true, allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), primaryKey: true, allowNull: false },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    added_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: 'customer_segment_members',
    underscored: true,
    timestamps: false,
  },
);

export { CustomerSegmentMember };
