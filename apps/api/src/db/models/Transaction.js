import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Transaction = sequelize.define(
  'Transaction',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    journal_entry_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    account_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    debit: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    credit: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    description: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  },
  {
    tableName: 'transactions',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(txn) {
        if (!txn.id) txn.id = generateId();
      },
    },
  },
);

export { Transaction };
