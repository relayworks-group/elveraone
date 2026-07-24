'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('invoices', {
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
      customer_id: { type: Sequelize.CHAR(26), allowNull: true },
      order_id: { type: Sequelize.CHAR(26), allowNull: true },
      invoice_number: { type: Sequelize.STRING(32), allowNull: false },
      status: {
        type: Sequelize.ENUM('draft', 'sent', 'paid', 'void'),
        allowNull: false,
        defaultValue: 'draft',
      },
      issue_date: { type: Sequelize.DATEONLY, allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      subtotal: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      amount_paid: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: 'AUD' },
      notes: { type: Sequelize.STRING(1000), allowNull: true },
      paid_at: { type: Sequelize.DATE(6), allowNull: true },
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

    await queryInterface.addIndex('invoices', ['workspace_id', 'invoice_number'], {
      name: 'invoices_workspace_number_unique',
      unique: true,
    });
    await queryInterface.addIndex('invoices', ['workspace_id', 'created_at'], {
      name: 'invoices_workspace_created_idx',
    });

    await queryInterface.createTable('invoice_items', {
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
      invoice_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      product_id: { type: Sequelize.CHAR(26), allowNull: true },
      account_id: { type: Sequelize.CHAR(26), allowNull: true },
      description: { type: Sequelize.STRING(500), allowNull: false },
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

    await queryInterface.addIndex('invoice_items', ['invoice_id'], {
      name: 'invoice_items_invoice_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('invoice_items');
    await queryInterface.dropTable('invoices');
  },
};
