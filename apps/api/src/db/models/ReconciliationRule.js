import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A reconciliation rule (Jira 6.9). Evaluated lowest-priority-first,
 * first match wins, ties broken by id so the outcome is deterministic.
 *
 * The matching predicate itself lives in @elvera/shared (`ruleMatches`) so the
 * editor's live preview and the server run identical logic.
 */
const ReconciliationRule = sequelize.define(
  'ReconciliationRule',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    priority: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // null = every feed in the workspace.
    bank_account_id: { type: DataTypes.CHAR(26), allowNull: true },

    match_description_contains: { type: DataTypes.STRING(255), allowNull: true },
    match_direction: {
      type: DataTypes.ENUM('money_in', 'money_out', 'any'),
      allowNull: false,
      defaultValue: 'any',
    },
    match_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
    match_amount_min: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
    match_amount_max: { type: DataTypes.DECIMAL(14, 2), allowNull: true },

    action_account_id: { type: DataTypes.CHAR(26), allowNull: false },
    gst_treatment: {
      type: DataTypes.ENUM('inclusive', 'free'),
      allowNull: false,
      defaultValue: 'inclusive',
    },
    // true posts unattended from the sync worker; false only suggests.
    auto_apply: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'reconciliation_rules',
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

export { ReconciliationRule };
