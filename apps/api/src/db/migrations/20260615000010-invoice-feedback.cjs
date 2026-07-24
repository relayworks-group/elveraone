'use strict';

/**
 * Invoice client feedback (2026-06-15):
 *   INV-103  add the `approved` status (approve without sending)
 *   INV-104  per-line GST inclusive/exclusive mode
 *   INV-105  optional product/SKU link on a line
 *
 * Forward-only. The status ENUM gains 'approved'; invoice_items gains
 * product_id / sku / gst_mode.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('invoices', 'status', {
      type: Sequelize.ENUM('draft', 'approved', 'sent', 'partial', 'paid', 'overdue', 'void'),
      allowNull: false,
      defaultValue: 'draft',
    });

    const cols = await queryInterface.describeTable('invoice_items');
    if (!cols.product_id) {
      await queryInterface.addColumn('invoice_items', 'product_id', {
        type: Sequelize.CHAR(26),
        allowNull: true,
        defaultValue: null,
      });
    }
    if (!cols.sku) {
      await queryInterface.addColumn('invoice_items', 'sku', {
        type: Sequelize.STRING(64),
        allowNull: true,
        defaultValue: null,
      });
    }
    if (!cols.gst_mode) {
      await queryInterface.addColumn('invoice_items', 'gst_mode', {
        type: Sequelize.ENUM('exclusive', 'inclusive'),
        allowNull: false,
        defaultValue: 'exclusive',
      });
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('invoice_items', 'product_id');
    await queryInterface.removeColumn('invoice_items', 'sku');
    await queryInterface.removeColumn('invoice_items', 'gst_mode');
    await queryInterface.changeColumn('invoices', 'status', {
      type: Sequelize.ENUM('draft', 'sent', 'partial', 'paid', 'overdue', 'void'),
      allowNull: false,
      defaultValue: 'draft',
    });
  },
};
