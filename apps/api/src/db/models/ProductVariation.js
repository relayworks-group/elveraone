import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const ProductVariation = sequelize.define(
  'ProductVariation',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    product_id: {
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
    size: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    color: {
      type: DataTypes.STRING(64),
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
    cost_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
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
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'product_variations',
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

export { ProductVariation };
