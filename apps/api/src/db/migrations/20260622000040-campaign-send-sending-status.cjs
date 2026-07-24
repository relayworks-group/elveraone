'use strict';

/**
 * Add an in-flight 'sending' state to campaign_sends.status so the deliver
 * worker can atomically claim a recipient (pending → sending) before calling
 * the provider — closing the double-send race on retries/concurrency.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('campaign_sends', 'status', {
      type: Sequelize.ENUM('pending', 'sending', 'sent', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('campaign_sends', 'status', {
      type: Sequelize.ENUM('pending', 'sent', 'failed'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },
};
