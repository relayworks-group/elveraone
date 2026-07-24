'use strict';

/**
 * INV-106 — business contact + bank/BPAY details for branded tax invoices.
 * These appear on the invoice document and the downloadable PDF (seller
 * address/phone/email, EFT + BPAY payment instructions, a footer note).
 *
 * Forward-only; all nullable so existing workspaces are unaffected.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('business_settings');
    const add = async (name, spec) => {
      if (!cols[name]) await queryInterface.addColumn('business_settings', name, spec);
    };
    await add('business_address', { type: Sequelize.STRING(512), allowNull: true });
    await add('business_phone', { type: Sequelize.STRING(64), allowNull: true });
    await add('business_email', { type: Sequelize.STRING(255), allowNull: true });
    await add('bank_account_name', { type: Sequelize.STRING(255), allowNull: true });
    await add('bank_bsb', { type: Sequelize.STRING(16), allowNull: true });
    await add('bank_account_number', { type: Sequelize.STRING(32), allowNull: true });
    await add('bpay_biller_code', { type: Sequelize.STRING(16), allowNull: true });
    await add('invoice_footer', { type: Sequelize.STRING(1000), allowNull: true });
  },

  async down(queryInterface) {
    for (const c of [
      'business_address',
      'business_phone',
      'business_email',
      'bank_account_name',
      'bank_bsb',
      'bank_account_number',
      'bpay_biller_code',
      'invoice_footer',
    ]) {
      await queryInterface.removeColumn('business_settings', c);
    }
  },
};
