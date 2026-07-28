import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const StorePage = sequelize.define(
  'StorePage',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    page_type: {
      type: DataTypes.ENUM('home', 'category', 'product', 'cart', 'checkout', 'custom'),
      allowNull: false,
    },
    slug: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '' },
    title: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '' },
    blocks: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    live_version_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    is_published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Per-page SEO overrides; NULL/'' falls back to the store-wide values
    // on store_settings at render time (EPIC 13.10).
    seo_title: { type: DataTypes.STRING(160), allowNull: true, defaultValue: null },
    seo_description: { type: DataTypes.STRING(320), allowNull: true, defaultValue: null },
    og_image_url: { type: DataTypes.STRING(1024), allowNull: true, defaultValue: null },
  },
  {
    tableName: 'store_pages',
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

export { StorePage };
