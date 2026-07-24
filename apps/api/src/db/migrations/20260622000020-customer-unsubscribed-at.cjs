'use strict';

/**
 * Marketing opt-out timestamp. Set when a customer replies STOP to an SMS
 * (Twilio inbound webhook) or unsubscribes from email. Distinct from
 * marketing_consent (the opt-in): a customer can have consented and later
 * opted out, and we must honour the opt-out. Campaign audience resolution
 * excludes anyone with unsubscribed_at set.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('customers', 'unsubscribed_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('customers', 'unsubscribed_at');
  },
};
