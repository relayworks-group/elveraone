'use strict';

/**
 * Add `bank_reconciliation` to the journals.source_type ENUM (Jira 6.8).
 *
 * Reconciling a statement line to a chart account posts a journal keyed
 * (workspace_id, 'bank_reconciliation', imported_transaction.id), so the
 * existing journals_workspace_source_uniq index gives replay protection for
 * free — matching the same line twice returns the existing journal rather than
 * double-posting.
 *
 * The invoice and expense match paths deliberately do NOT use this source type:
 * an invoice match posts through the existing 'invoice_payment' path, and an
 * expense that is already correctly funded writes no journal at all.
 *
 * MUST ship in the same commit as the DataTypes.ENUM in db/models/Journal.js —
 * MySQL strict mode rejects an INSERT carrying a value the column lacks, and the
 * model is the only thing that emits it.
 *
 * Forward-only (down narrows the ENUM back, which fails if rows already use the
 * new value — acceptable under the forward-only policy).
 */
const FULL = [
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
  'bank_reconciliation',
];
const PRIOR = FULL.filter((v) => v !== 'bank_reconciliation');

const enumList = (vals) => vals.map((v) => `'${v}'`).join(', ');

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE \`journals\` MODIFY COLUMN \`source_type\` ENUM(${enumList(FULL)}) NOT NULL;`,
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE \`journals\` MODIFY COLUMN \`source_type\` ENUM(${enumList(PRIOR)}) NOT NULL;`,
    );
  },
};
