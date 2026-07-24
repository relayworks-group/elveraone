'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_orders', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      vendor_name: { type: Sequelize.STRING(255), allowNull: false },
      po_number: { type: Sequelize.STRING(32), allowNull: false },
      status: {
        type: Sequelize.ENUM('draft', 'ordered', 'partially_received', 'received', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      order_date: { type: Sequelize.DATEONLY, allowNull: true },
      expected_date: { type: Sequelize.DATEONLY, allowNull: true },
      subtotal: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      notes: { type: Sequelize.STRING(1000), allowNull: true },
      received_at: { type: Sequelize.DATE(6), allowNull: true },
      created_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
      },
      updated_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'),
      },
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    await queryInterface.addIndex('purchase_orders', ['workspace_id', 'po_number'], {
      name: 'purchase_orders_workspace_number_unique',
      unique: true,
    });
    await queryInterface.addIndex('purchase_orders', ['workspace_id', 'status'], {
      name: 'purchase_orders_workspace_status_idx',
    });

    await queryInterface.createTable('purchase_order_items', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      purchase_order_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'purchase_orders', key: 'id' },
        onDelete: 'CASCADE',
      },
      // NULL until a brand-new product is created on receive; otherwise an existing product.
      product_id: { type: Sequelize.CHAR(26), allowNull: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      sku: { type: Sequelize.STRING(64), allowNull: true },
      quantity_ordered: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      quantity_received: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      unit_cost: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      line_total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      created_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
      },
      updated_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'),
      },
    });

    await queryInterface.addIndex('purchase_order_items', ['purchase_order_id'], {
      name: 'purchase_order_items_po_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_items');
    await queryInterface.dropTable('purchase_orders');
  },
};
