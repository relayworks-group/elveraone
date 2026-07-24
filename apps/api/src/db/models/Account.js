import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Account = sequelize.define(
  'Account',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    code: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('asset', 'liability', 'equity', 'revenue', 'expense'),
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    is_system: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'accounts',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(account) {
        if (!account.id) account.id = generateId();
      },
    },
  },
);

export { Account };
