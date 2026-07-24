'use strict';

/**
 * Link an invoice back to the order it was raised for (Jira 8.1 — POS sale).
 *
 * A POS sale creates an Order (the sales/inventory record) and an Invoice
 * (the tax receipt) in one transaction; this nullable FK ties the pair
 * together so the receipt is discoverable from the order and vice-versa.
 * Nullable because storefront/manual invoices don't originate from an order.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('invoices', 'order_id', {
      type: Sequelize.CHAR(26),
      allowNull: true,
      references: { model: 'orders', key: 'id' },
      onDelete: 'SET NULL',
    });
    await queryInterface.addIndex('invoices', ['workspace_id', 'order_id'], {
      name: 'invoices_workspace_order_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('invoices', 'invoices_workspace_order_idx');
    await queryInterface.removeColumn('invoices', 'order_id');
  },
};
