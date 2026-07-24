'use strict';

/**
 * Add `payroll_payment` (net wages paid, Jira 9.4) and `super_payment` (super
 * paid to a fund, Jira 9.5) to the journals.source_type ENUM. A processed pay
 * run already uses `payroll` on the payrun id, so paying it needs a distinct
 * source_type to keep the (workspace, source_type, source_id) idempotency key
 * unique.
 *
 * Forward-only (down narrows the ENUM back, which fails if rows already use
 * the new values — acceptable for a forward-only migration policy).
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
];
const PRIOR = FULL.filter((v) => v !== 'payroll_payment' && v !== 'super_payment');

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
