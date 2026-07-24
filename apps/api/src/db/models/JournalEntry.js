import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const JournalEntry = sequelize.define(
  'JournalEntry',
  {
    id: {
      type: DataTypes.CHAR(26),
      primaryKey: true,
    },
    workspace_id: {
      type: DataTypes.CHAR(26),
      allowNull: false,
    },
    entry_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    memo: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    source_type: {
      type: DataTypes.ENUM(
        'sale',
        'expense',
        'purchase_receipt',
        'invoice',
        'manual',
        'payrun',
        'payrun_payment',
        'super_payment',
      ),
      allowNull: false,
      defaultValue: 'manual',
    },
    source_id: {
      type: DataTypes.CHAR(26),
      allowNull: true,
    },
    basis: {
      type: DataTypes.ENUM('cash', 'accrual'),
      allowNull: false,
      defaultValue: 'accrual',
    },
    status: {
      type: DataTypes.ENUM('posted', 'void'),
      allowNull: false,
      defaultValue: 'posted',
    },
    created_by: {
      type: DataTypes.CHAR(26),
      allowNull: true,
    },
  },
  {
    tableName: 'journal_entries',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(entry) {
        if (!entry.id) entry.id = generateId();
      },
    },
  },
);

export { JournalEntry };
