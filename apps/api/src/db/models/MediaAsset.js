import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const MediaAsset = sequelize.define(
  'MediaAsset',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(160), allowNull: false },
    url: { type: DataTypes.STRING(1024), allowNull: false },
    key: { type: DataTypes.STRING(512), allowNull: false },
    content_type: { type: DataTypes.STRING(128), allowNull: true },
    size: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    width: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    height: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
  },
  {
    tableName: 'media_assets',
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

export { MediaAsset };
