'use strict';

/**
 * Purchase orders (Jira 8.4 / 8.5).
 *
 *  - `purchase_orders` — a supplier order. Costs are held GST-exclusive
 *    (`subtotal`), with `tax_total` the input GST and `total` inclusive.
 *    Status walks draft → ordered → partial → received (or cancelled).
 *
 *  - `purchase_order_items` — one row per ordered product. `product_id`
 *    references an existing product, or a brand-new inactive product the
 *    PO introduces. `received_qty` tracks partial receipts (Jira 8.5).
 *
 * Receiving a PO increments product stock and posts the inventory journal
 * (DR Inventory / DR GST Paid / CR Accounts Payable) — see 8.5.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_orders', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      po_number: { type: Sequelize.STRING(64), allowNull: false },
      supplier_name: { type: Sequelize.STRING(255), allowNull: false },
      status: {
        type: Sequelize.ENUM('draft', 'ordered', 'partial', 'received', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      order_date: { type: Sequelize.DATEONLY, allowNull: false },
      expected_date: { type: Sequelize.DATEONLY, allowNull: true },
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'AUD' },
      notes: { type: Sequelize.TEXT, allowNull: true },
      received_at: { type: Sequelize.DATE, allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('purchase_orders', ['workspace_id', 'order_date'], {
      name: 'purchase_orders_workspace_date_idx',
    });

    await queryInterface.createTable('purchase_order_items', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      purchase_order_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'purchase_orders', key: 'id' },
        onDelete: 'CASCADE',
      },
      product_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'products', key: 'id' },
        onDelete: 'SET NULL',
      },
      product_name: { type: Sequelize.STRING(255), allowNull: false },
      sku: { type: Sequelize.STRING(120), allowNull: true },
      quantity: { type: Sequelize.INTEGER, allowNull: false },
      received_qty: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      unit_cost: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      line_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('purchase_order_items', ['workspace_id', 'purchase_order_id'], {
      name: 'purchase_order_items_workspace_po_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_items');
    await queryInterface.dropTable('purchase_orders');
  },
};
