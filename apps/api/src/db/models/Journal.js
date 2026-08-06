import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

const Journal = sequelize.define(
  'Journal',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    memo: { type: DataTypes.STRING(255), allowNull: true, defaultValue: null },
    source_type: {
      type: DataTypes.ENUM(
        'order',
        'refund',
        'expense',
        'inventory_adjustment',
        'payroll',
        'payroll_payment',
        'super_payment',
        'manual',
        'invoice_payment',
        'invoice',
        // Reconciling a bank line to a chart account (Jira 6.8). source_id is
        // the imported_transaction id, so the (workspace, source_type,
        // source_id) unique index makes a replayed match a no-op.
        'bank_reconciliation',
      ),
      allowNull: false,
    },
    source_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
    posted_by_user_id: { type: DataTypes.CHAR(26), allowNull: true, defaultValue: null },
  },
  {
    tableName: 'journals',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { Journal };
