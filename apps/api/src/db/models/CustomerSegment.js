import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const CustomerSegment = sequelize.define(
  'CustomerSegment',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: true, defaultValue: null },
    // 'dynamic' → membership computed from `criteria` at read/send time.
    // 'static'  → membership is the explicit list in customer_segment_members.
    kind: {
      type: DataTypes.ENUM('dynamic', 'static'),
      allowNull: false,
      defaultValue: 'dynamic',
    },
    // Criteria object evaluated by the shared `evaluateSegmentCriteria`
    // helper (same logic on client preview and server send). Null for
    // static segments.
    criteria: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'customer_segments',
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

export { CustomerSegment };
