'use strict';

/**
 * Snapshot the product's cost price onto each order item at order-create
 * time. We need this so the COGS posting at payment-confirmed time uses
 * the cost at SALE time, not whatever the product's cost has been edited
 * to since. Without the snapshot, retroactive cost edits would silently
 * rewrite historical margin reports.
 *
 * NULLable for existing pending rows that pre-date this column — the
 * posting service treats NULL as $0 COGS and logs a warning so the
 * operator can fix it after the fact via a manual journal.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('order_items', 'cost_price_snapshot', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('order_items', 'cost_price_snapshot');
  },
};
