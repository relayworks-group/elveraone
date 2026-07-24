import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    email_verified_at: {
      type: DataTypes.DATE(6),
      allowNull: true,
      defaultValue: null,
    },
    locked_at: {
      type: DataTypes.DATE(6),
      allowNull: true,
      defaultValue: null,
    },
    current_workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: true,
      defaultValue: null,
    },
    platform_role: {
      type: DataTypes.ENUM('user', 'platform_admin'),
      allowNull: false,
      defaultValue: 'user',
    },
    mfa_secret: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    mfa_enabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    mfa_recovery_codes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    notification_preferences: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: null,
    },
    avatar_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    tableName: 'users',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(user) {
        if (!user.id) user.id = generateId();
      },
    },
  },
);

export { User };
