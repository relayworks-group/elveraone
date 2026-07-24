'use strict';

/**
 * Customer interactions (Jira 6.x).
 *
 * Append-only log of touchpoints with a customer — notes, sent emails,
 * sent SMS, phone calls. The CRM detail page renders this as a
 * timeline. Notes are internal (no outbound channel); email/sms/call
 * carry direction so we can show "Sent" vs "Received".
 *
 * Cascade-deletes with the parent customer (which itself is paranoid,
 * so soft-deleting a customer keeps the interaction chain intact).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_interactions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      type: {
        type: Sequelize.ENUM('note', 'email', 'sms', 'call'),
        allowNull: false,
      },
      // Notes are 'internal'. Email/sms/call carry the direction so
      // the timeline can show "Sent → customer" vs "Received from
      // customer". Defaulting to outbound matches the most common
      // logging case (the team sent or called the customer).
      direction: {
        type: Sequelize.ENUM('inbound', 'outbound', 'internal'),
        allowNull: false,
        defaultValue: 'outbound',
      },
      subject: { type: Sequelize.STRING(255), allowNull: true },
      body: { type: Sequelize.TEXT, allowNull: true },
      // Channel-specific payload: email message_id / phone number /
      // call duration / attachment refs. Free-form JSON so adding
      // future channels doesn't need a migration.
      channel_metadata: { type: Sequelize.JSON, allowNull: false, defaultValue: {} },
      recorded_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      // The moment the interaction actually happened, not when it was
      // logged. Defaults to the create time but the user can backdate.
      occurred_at: { type: Sequelize.DATE, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex(
      'customer_interactions',
      ['customer_id', 'occurred_at'],
      { name: 'customer_interactions_customer_occurred_idx' },
    );
    await queryInterface.addIndex(
      'customer_interactions',
      ['workspace_id', 'occurred_at'],
      { name: 'customer_interactions_workspace_occurred_idx' },
    );
    await queryInterface.addIndex(
      'customer_interactions',
      ['workspace_id', 'type', 'occurred_at'],
      { name: 'customer_interactions_workspace_type_occurred_idx' },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customer_interactions');
  },
};
