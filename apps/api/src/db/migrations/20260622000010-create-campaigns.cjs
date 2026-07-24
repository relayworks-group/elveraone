'use strict';

/**
 * Email & SMS campaigns (Jira 6.x — Email/SMS marketing).
 *
 *  - `campaigns` — the broadcast/automation definition. `segment_id`
 *    null = all consented customers; otherwise resolved against
 *    customer_segments at send time. `channel` routes the send worker
 *    through the email or SMS adapter.
 *
 *  - `campaign_sends` — one row per (campaign, customer). The UNIQUE
 *    (campaign_id, customer_id) constraint makes the fan-out idempotent:
 *    re-sending a campaign or retrying the prepare job never produces a
 *    duplicate send row, and the deliver worker records the provider
 *    message id against it.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('campaigns', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(255), allowNull: false },
      channel: { type: Sequelize.ENUM('email', 'sms'), allowNull: false },
      trigger: {
        type: Sequelize.ENUM(
          'manual',
          'new_customer',
          'first_order',
          'order_confirmation',
          'post_purchase',
          'abandoned_cart',
          'inactive',
        ),
        allowNull: false,
        defaultValue: 'manual',
      },
      status: {
        type: Sequelize.ENUM('draft', 'scheduled', 'sending', 'sent', 'paused', 'failed'),
        allowNull: false,
        defaultValue: 'draft',
      },
      segment_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'customer_segments', key: 'id' },
        onDelete: 'SET NULL',
      },
      subject: { type: Sequelize.STRING(255), allowNull: true },
      body: { type: Sequelize.TEXT, allowNull: false },
      scheduled_for: { type: Sequelize.DATE, allowNull: true },
      sent_at: { type: Sequelize.DATE, allowNull: true },
      recipients_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      sent_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      failed_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.addIndex('campaigns', ['workspace_id', 'created_at'], {
      name: 'campaigns_workspace_created_idx',
    });

    await queryInterface.createTable('campaign_sends', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      campaign_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'campaigns', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'customers', key: 'id' },
        onDelete: 'SET NULL',
      },
      channel: { type: Sequelize.ENUM('email', 'sms'), allowNull: false },
      recipient: { type: Sequelize.STRING(255), allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'sent', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      provider_message_id: { type: Sequelize.STRING(255), allowNull: true },
      error: { type: Sequelize.STRING(500), allowNull: true },
      attempts: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      sent_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('campaign_sends', ['workspace_id', 'campaign_id'], {
      name: 'campaign_sends_workspace_campaign_idx',
    });
    await queryInterface.addConstraint('campaign_sends', {
      type: 'unique',
      fields: ['campaign_id', 'customer_id'],
      name: 'campaign_sends_campaign_customer_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('campaign_sends');
    await queryInterface.dropTable('campaigns');
  },
};
