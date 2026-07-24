'use strict';

/**
 * Add `invoice_payment` to the journals.source_type ENUM.
 *
 * The original journals migration only listed the order-lifecycle
 * + payroll source types. When the invoice subsystem landed
 * (`postInvoicePayment`), it started emitting `source_type =
 * 'invoice_payment'` but the DB column never grew that value, so
 * MySQL silently truncated it to '' and rejected the INSERT with
 * `WARN_DATA_TRUNCATED`.
 *
 * `MODIFY COLUMN` rewrites the ENUM in place — fast on a small
 * table; safe because we're only adding a value, not removing one.
 *
 * Forward-only. The `down` reverts to the original 6-value ENUM
 * (which means it would fail if any rows had already used
 * `invoice_payment` — that's the right behaviour for a destructive
 * undo).
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`journals\`
      MODIFY COLUMN \`source_type\` ENUM(
        'order',
        'refund',
        'expense',
        'inventory_adjustment',
        'payroll',
        'manual',
        'invoice_payment'
      ) NOT NULL;
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE \`journals\`
      MODIFY COLUMN \`source_type\` ENUM(
        'order',
        'refund',
        'expense',
        'inventory_adjustment',
        'payroll',
        'manual'
      ) NOT NULL;
    `);
  },
};
