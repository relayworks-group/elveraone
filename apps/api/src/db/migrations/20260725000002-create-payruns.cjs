'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('payruns', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      payrun_number: { type: Sequelize.STRING(32), allowNull: false },
      period_start: { type: Sequelize.DATEONLY, allowNull: false },
      period_end: { type: Sequelize.DATEONLY, allowNull: false },
      payment_date: { type: Sequelize.DATEONLY, allowNull: false },
      pay_frequency: {
        type: Sequelize.ENUM('weekly', 'fortnightly', 'monthly'),
        allowNull: false,
        defaultValue: 'fortnightly',
      },
      status: {
        type: Sequelize.ENUM('draft', 'processed', 'paid'),
        allowNull: false,
        defaultValue: 'draft',
      },
      total_gross: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total_tax: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total_super: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      total_net: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      journal_entry_id: { type: Sequelize.CHAR(26), allowNull: true },
      paid_journal_entry_id: { type: Sequelize.CHAR(26), allowNull: true },
      processed_at: { type: Sequelize.DATE(6), allowNull: true },
      paid_at: { type: Sequelize.DATE(6), allowNull: true },
      created_by: { type: Sequelize.CHAR(26), allowNull: true },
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

    await queryInterface.addIndex('payruns', ['workspace_id', 'payrun_number'], {
      name: 'payruns_workspace_number_unique',
      unique: true,
    });
    await queryInterface.addIndex('payruns', ['workspace_id', 'created_at'], {
      name: 'payruns_workspace_created_idx',
    });

    await queryInterface.createTable('payrun_items', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      payrun_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'payruns', key: 'id' },
        onDelete: 'CASCADE',
      },
      staff_member_id: { type: Sequelize.CHAR(26), allowNull: false },
      hours: { type: Sequelize.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },
      gross: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      tax: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      super_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      net: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      notes: { type: Sequelize.STRING(500), allowNull: true },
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

    await queryInterface.addIndex('payrun_items', ['payrun_id'], {
      name: 'payrun_items_payrun_idx',
    });
    await queryInterface.addIndex('payrun_items', ['workspace_id', 'staff_member_id'], {
      name: 'payrun_items_workspace_staff_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payrun_items');
    await queryInterface.dropTable('payruns');
  },
};
