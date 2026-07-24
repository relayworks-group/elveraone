'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('business_settings', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        unique: true,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      business_name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      abn: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'AUD',
      },
      timezone: {
        type: Sequelize.STRING(50),
        allowNull: false,
        defaultValue: 'Australia/Sydney',
      },
      accounting_basis: {
        type: Sequelize.ENUM('accrual', 'cash'),
        allowNull: false,
        defaultValue: 'accrual',
      },
      is_gst_registered: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      has_staff: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      financial_year_start_month: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 7,
      },
      default_invoice_due_days: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 14,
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable('business_settings');
  },
};
