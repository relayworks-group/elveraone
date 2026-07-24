'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('campaigns', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(255), allowNull: false },
      channel: { type: Sequelize.ENUM('email', 'sms'), allowNull: false },
      status: {
        type: Sequelize.ENUM('draft', 'scheduled', 'sending', 'sent', 'failed', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      subject: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      body: { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
      segment_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        defaultValue: null,
        references: { model: 'customer_segments', key: 'id' },
        onDelete: 'SET NULL',
      },
      scheduled_at: { type: Sequelize.DATE(6), allowNull: true, defaultValue: null },
      recipients_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      sent_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      failed_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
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

    await queryInterface.addIndex('campaigns', ['workspace_id', 'created_at'], {
      name: 'campaigns_workspace_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('campaigns');
  },
};
