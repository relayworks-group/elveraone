import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';

const StripeEvent = sequelize.define(
  'StripeEvent',
  {
    id: { type: DataTypes.STRING(64), primaryKey: true },
    type: { type: DataTypes.STRING(64), allowNull: false },
    payload: { type: DataTypes.JSON, allowNull: false },
    received_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    processed_at: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    error: { type: DataTypes.TEXT, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'stripe_events',
    underscored: true,
    timestamps: true,
  },
);

export { StripeEvent };
