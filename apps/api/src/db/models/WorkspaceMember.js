import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const WorkspaceMember = sequelize.define(
  'WorkspaceMember',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('owner', 'admin', 'member', 'viewer'),
      allowNull: false,
      defaultValue: 'member',
    },
  },
  {
    tableName: 'workspace_members',
    underscored: true,
    timestamps: true,
    paranoid: true, // soft delete via deleted_at
    hooks: {
      beforeCreate(member) {
        if (!member.id) member.id = generateId();
      },
    },
  },
);

export { WorkspaceMember };
