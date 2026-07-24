import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const StorePageVersion = sequelize.define(
  'StorePageVersion',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    page_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'Untitled' },
    status: {
      type: DataTypes.ENUM('live', 'draft', 'archived'),
      allowNull: false,
      defaultValue: 'draft',
    },
    blocks: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },

    chrome: { type: DataTypes.JSON, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'store_page_versions',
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

export { StorePageVersion };
