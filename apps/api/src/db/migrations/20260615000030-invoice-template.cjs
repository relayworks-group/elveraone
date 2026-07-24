'use strict';

/**
 * INV-106 (templates) — which invoice design a workspace uses. Applies to the
 * on-screen invoice and the downloadable PDF. Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('business_settings');
    if (!cols.invoice_template) {
      await queryInterface.addColumn('business_settings', 'invoice_template', {
        type: Sequelize.ENUM('classic', 'modern', 'minimal'),
        allowNull: false,
        defaultValue: 'classic',
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('business_settings', 'invoice_template');
  },
};
