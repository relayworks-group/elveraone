'use strict';

/**
 * Extend journal_entries.source_type with the payroll event types so pay runs
 * and super payments can post to the ledger (Epic 9.3/9.4/9.5).
 */
const WITH_PAYROLL =
  "ENUM('sale','expense','purchase_receipt','invoice','manual','payrun','payrun_payment','super_payment')";
const WITHOUT_PAYROLL = "ENUM('sale','expense','purchase_receipt','invoice','manual')";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE journal_entries MODIFY COLUMN source_type ${WITH_PAYROLL} NOT NULL DEFAULT 'manual'`,
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE journal_entries MODIFY COLUMN source_type ${WITHOUT_PAYROLL} NOT NULL DEFAULT 'manual'`,
    );
  },
};
