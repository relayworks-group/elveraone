'use strict';

/**
 * Weighted-average cost per product (Jira 8.5). Product cost was pruned from
 * the catalogue earlier because it's sourced per purchase order — this restores
 * it as a moving average maintained by PO receipts:
 *
 *   new_avg = (old_qty * old_avg + received_qty * unit_cost) / (old_qty + received_qty)
 *
 * Null until the first receipt. Feeds inventory valuation and, later, COGS at
 * sale. GST-exclusive.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('products', 'average_cost', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('products', 'average_cost');
  },
};
