import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A bank feed (Jira 6.1) — not a ledger account. `chart_account_id` is the
 * 1xxx asset row reconciliation posts the bank leg into.
 */
const BankAccount = sequelize.define(
  'BankAccount',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    // Validated as an active, in-workspace account of type 'asset' by the
    // service — postInvoicePayment hard-requires an asset.
    chart_account_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    institution: { type: DataTypes.STRING(255), allowNull: true },
    masked_number: { type: DataTypes.STRING(64), allowNull: true },
    currency: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'AUD' },
    // 'basiq' | 'plaid' | null when the merchant added the account by hand.
    provider: { type: DataTypes.STRING(20), allowNull: true },
    provider_account_id: { type: DataTypes.STRING(255), allowNull: true },
    // Polymorphic → basiq_connections | plaid_connections, keyed by provider.
    connection_id: { type: DataTypes.CHAR(26), allowNull: true },
    current_balance: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
    last_synced_at: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: 'bank_accounts',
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

export { BankAccount };
