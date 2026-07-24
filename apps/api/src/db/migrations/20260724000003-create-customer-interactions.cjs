'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_interactions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      type: { type: Sequelize.ENUM('note', 'email', 'sms', 'call'), allowNull: false, defaultValue: 'note' },
      subject: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      body: { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
      direction: { type: Sequelize.STRING(10), allowNull: true, defaultValue: null },
      created_by: { type: Sequelize.CHAR(26), allowNull: true, defaultValue: null },
      occurred_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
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
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    await queryInterface.addIndex('customer_interactions', ['workspace_id', 'customer_id', 'created_at'], {
      name: 'customer_interactions_ws_customer_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customer_interactions');
  },
};
