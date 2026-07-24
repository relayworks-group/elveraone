'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customers', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      email: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      name: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      phone: { type: Sequelize.STRING(32), allowNull: true, defaultValue: null },
      company: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      billing_address: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      shipping_address: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      tags: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      notes: { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
      total_spent: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      orders_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      unsubscribed_at: { type: Sequelize.DATE(6), allowNull: true, defaultValue: null },
      sms_unsubscribed_at: { type: Sequelize.DATE(6), allowNull: true, defaultValue: null },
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

    await queryInterface.addIndex('customers', ['workspace_id', 'created_at'], {
      name: 'customers_workspace_created_idx',
    });

    // Email uniqueness within a workspace. Emails are normalised to
    // lowercase server-side before insert. NULL emails are permitted and
    // (per MySQL semantics) never collide, so phone-only customers coexist.
    await queryInterface.addIndex('customers', ['workspace_id', 'email'], {
      name: 'customers_workspace_email_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customers');
  },
};
