'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('orders', {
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
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
      },
      order_number: {
        type: Sequelize.STRING(32),
        allowNull: false,
      },
      channel: {
        type: Sequelize.ENUM('storefront', 'pos'),
        allowNull: false,
        defaultValue: 'storefront',
      },
      status: {
        type: Sequelize.ENUM('pending', 'paid', 'cancelled', 'refunded'),
        allowNull: false,
        defaultValue: 'pending',
      },
      subtotal: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      shipping_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      discount_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: 'AUD' },
      payment_method: { type: Sequelize.STRING(32), allowNull: true },
      paid_at: { type: Sequelize.DATE(6), allowNull: true },
      notes: { type: Sequelize.STRING(1000), allowNull: true },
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

    await queryInterface.addIndex('orders', ['workspace_id', 'order_number'], {
      name: 'orders_workspace_number_unique',
      unique: true,
    });
    await queryInterface.addIndex('orders', ['workspace_id', 'created_at'], {
      name: 'orders_workspace_created_idx',
    });

    await queryInterface.createTable('order_items', {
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
      order_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'orders', key: 'id' },
        onDelete: 'CASCADE',
      },
      product_id: { type: Sequelize.CHAR(26), allowNull: true },
      variation_id: { type: Sequelize.CHAR(26), allowNull: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      sku: { type: Sequelize.STRING(64), allowNull: true },
      quantity: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      unit_price: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      line_total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_status: {
        type: Sequelize.ENUM('taxable', 'gst_free', 'input_taxed'),
        allowNull: false,
        defaultValue: 'taxable',
      },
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

    await queryInterface.addIndex('order_items', ['order_id'], {
      name: 'order_items_order_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('order_items');
    await queryInterface.dropTable('orders');
  },
};
