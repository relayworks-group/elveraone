import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

// Join row for STATIC segments only. Dynamic segments never write here —
// their membership is computed from criteria at read/send time.
const CustomerSegmentMember = sequelize.define(
  'CustomerSegmentMember',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    segment_id: { type: DataTypes.CHAR(26), allowNull: false },
    customer_id: { type: DataTypes.CHAR(26), allowNull: false },
  },
  {
    tableName: 'customer_segment_members',
    underscored: true,
    timestamps: true,
    paranoid: false,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { CustomerSegmentMember };
