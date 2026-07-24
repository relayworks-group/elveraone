import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const InvoiceItem = sequelize.define(
  'InvoiceItem',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    invoice_id: { type: DataTypes.CHAR(26), allowNull: false },
    product_id: { type: DataTypes.CHAR(26), allowNull: true },
    account_id: { type: DataTypes.CHAR(26), allowNull: true },
    description: { type: DataTypes.STRING(500), allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    unit_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    gst_status: {
      type: DataTypes.ENUM('taxable', 'gst_free', 'input_taxed'),
      allowNull: false,
      defaultValue: 'taxable',
    },
  },
  {
    tableName: 'invoice_items',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(item) {
        if (!item.id) item.id = generateId();
      },
    },
  },
);

export { InvoiceItem };
