'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('expenses', {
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
      vendor_name: { type: Sequelize.STRING(255), allowNull: true },
      // Expense (P&L) account this spend is categorised against.
      category_account_id: { type: Sequelize.CHAR(26), allowNull: true },
      // Bank/cash account the money left from (set when paid).
      payment_account_id: { type: Sequelize.CHAR(26), allowNull: true },
      expense_date: { type: Sequelize.DATEONLY, allowNull: false },
      description: { type: Sequelize.STRING(500), allowNull: true },
      reference: { type: Sequelize.STRING(100), allowNull: true },
      subtotal: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      gst_status: {
        type: Sequelize.ENUM('taxable', 'gst_free', 'input_taxed'),
        allowNull: false,
        defaultValue: 'taxable',
      },
      status: {
        type: Sequelize.ENUM('unpaid', 'paid'),
        allowNull: false,
        defaultValue: 'unpaid',
      },
      paid_at: { type: Sequelize.DATE(6), allowNull: true },
      // [{ url, name }] receipt attachments (S3 URLs from the presign flow).
      attachments: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      // Link to the posted journal entry (set once posted).
      journal_entry_id: { type: Sequelize.CHAR(26), allowNull: true },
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

    await queryInterface.addIndex('expenses', ['workspace_id', 'expense_date'], {
      name: 'expenses_workspace_date_idx',
    });
    await queryInterface.addIndex('expenses', ['workspace_id', 'status'], {
      name: 'expenses_workspace_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expenses');
  },
};
