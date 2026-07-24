'use strict';

/**
 * Add `invoice` to the journals.source_type ENUM.
 *
 * `postInvoiceSale` books the accrual receivable when an invoice is issued
 * (approve/send) with `source_type = 'invoice'`. Without this value MySQL
 * truncates it to '' and rejects the INSERT (WARN_DATA_TRUNCATED).
 *
 * `MODIFY COLUMN` rewrites the ENUM in place — fast on a small table, safe
 * because we're only adding a value. Forward-only.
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
        'invoice_payment',
        'invoice'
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
        'manual',
        'invoice_payment'
      ) NOT NULL;
    `);
  },
};
