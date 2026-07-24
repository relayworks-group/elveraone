'use strict';

/**
 * Gratuity captured on a POS sale (Jira 8.2 — POS register tip presets).
 *
 * Kept separate from the goods total: `total` stays goods-only (so revenue +
 * GST are unaffected), and the tip is booked as a liability owed to staff
 * (DR Bank / CR Tips Payable, GST-free). The customer is charged total + tip.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('orders', 'tip_amount', {
      type: Sequelize.DECIMAL(14, 2),
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('orders', 'tip_amount');
  },
};
