'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('campaign_sends', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      campaign_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'campaigns', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      channel: { type: Sequelize.ENUM('email', 'sms'), allowNull: false },
      status: {
        type: Sequelize.ENUM('queued', 'sent', 'delivered', 'failed', 'skipped'),
        allowNull: false,
        defaultValue: 'queued',
      },
      provider_message_id: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      error: { type: Sequelize.STRING(500), allowNull: true, defaultValue: null },
      sent_at: { type: Sequelize.DATE(6), allowNull: true, defaultValue: null },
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

    // Idempotent fan-out: one send row per (campaign, customer).
    await queryInterface.addIndex('campaign_sends', ['campaign_id', 'customer_id'], {
      name: 'campaign_sends_campaign_customer_unique',
      unique: true,
    });
    await queryInterface.addIndex('campaign_sends', ['workspace_id', 'campaign_id'], {
      name: 'campaign_sends_workspace_campaign_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('campaign_sends');
  },
};
