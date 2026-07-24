import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const JournalEntry = sequelize.define(
  'JournalEntry',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    journal_id: { type: DataTypes.CHAR(26), allowNull: false },
    account_id: { type: DataTypes.CHAR(26), allowNull: false },
    debit: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    credit: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    description: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
  },
  {
    tableName: 'journal_entries',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { JournalEntry };
