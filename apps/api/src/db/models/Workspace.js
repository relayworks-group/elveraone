import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Workspace = sequelize.define(
  'Workspace',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    slug: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    plan: {
      type: DataTypes.ENUM('trial', 'starter', 'pro', 'enterprise'),
      allowNull: false,
      defaultValue: 'trial',
    },
    subscription_status: {
      type: DataTypes.ENUM('active', 'past_due', 'canceled'),
      allowNull: true,
      defaultValue: null,
    },
    current_period_end: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    trial_ends_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    logo_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    tableName: 'workspaces',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(workspace) {
        if (!workspace.id) workspace.id = generateId();
      },
    },
  },
);

export { Workspace };
