import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A raw statement line (Jira 6.5 / 6.7).
 *
 * `amount` is SIGNED: positive is money in, negative is money out. Provider
 * mappers normalise to this convention (Basiq already matches it; Plaid's
 * /transactions/sync uses the opposite sign and is negated on the way in).
 *
 * NOTE: the sync path inserts via bulkCreate, which skips this beforeCreate
 * hook — the repository mints `id: generateId()` inline for those rows.
 */
const ImportedTransaction = sequelize.define(
  'ImportedTransaction',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    bank_account_id: { type: DataTypes.CHAR(26), allowNull: false },
    // NOT NULL by design — a NULL here would escape the dedup unique index.
    external_id: { type: DataTypes.STRING(255), allowNull: false },
    date: { type: DataTypes.DATEONLY, allowNull: false },
    posted_at: { type: DataTypes.DATE, allowNull: true },
    description: { type: DataTypes.STRING(500), allowNull: true },
    merchant_name: { type: DataTypes.STRING(255), allowNull: true },
    amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    balance: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
    status: {
      type: DataTypes.ENUM('unmatched', 'matched', 'ignored'),
      allowNull: false,
      defaultValue: 'unmatched',
    },
    raw: { type: DataTypes.JSON, allowNull: true },
    suggested_account_id: { type: DataTypes.CHAR(26), allowNull: true },
    suggested_rule_id: { type: DataTypes.CHAR(26), allowNull: true },
    // 'account' | 'invoice' | 'expense' (order is reserved, not yet supported).
    matched_reference_type: { type: DataTypes.STRING(20), allowNull: true },
    matched_reference_id: { type: DataTypes.CHAR(26), allowNull: true },
    matched_journal_id: { type: DataTypes.CHAR(26), allowNull: true },
    matched_at: { type: DataTypes.DATE, allowNull: true },
    matched_by_user_id: { type: DataTypes.CHAR(26), allowNull: true },
  },
  {
    tableName: 'imported_transactions',
    underscored: true,
    timestamps: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { ImportedTransaction };
