import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Product = sequelize.define(
  'Product',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    sku: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    sale_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    tax_rate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    // Weighted-average cost, maintained by PO receipts (Jira 8.5). Null until
    // the first receipt. GST-exclusive.
    average_cost: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    category_id: {
      type: DataTypes.CHAR(26),
      allowNull: true,
    },
    track_inventory: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    stock_quantity: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    low_stock_threshold: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    image_url: {
      type: DataTypes.STRING(1024),
      allowNull: true,
    },
    images: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: null,
    },
    has_variations: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    variation_type: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    tags: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: null,
    },
    visible_website: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    visible_pos: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    visible_wholesale: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: 'products',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(product) {
        if (!product.id) product.id = generateId();
      },
    },
  },
);

export { Product };
