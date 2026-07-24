import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const InvoiceItem = sequelize.define(
  'InvoiceItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    invoice_id: { type: DataTypes.CHAR(26), allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    product_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    sku: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    description: { type: DataTypes.STRING(512), allowNull: false },
    quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 1 },
    rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    gst_status: {
      type: DataTypes.ENUM('gst', 'gst_free', 'input_taxed', 'export'),
      allowNull: false,
      defaultValue: 'gst',
    },
    gst_mode: {
      type: DataTypes.ENUM('exclusive', 'inclusive'),
      allowNull: false,
      defaultValue: 'exclusive',
    },
    gst_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
  },
  {
    tableName: 'invoice_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { InvoiceItem };
