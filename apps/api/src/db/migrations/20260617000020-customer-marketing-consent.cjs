'use strict';

/**
 * Marketing consent on customers — captured by the checkout opt-in tickbox
 * (email + SMS). Stored with a timestamp + source for the AU Spam Act 2003
 * audit trail. Defaults to false (no consent) so existing rows are unaffected.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('customers');
    if (!table.marketing_consent) {
      await queryInterface.addColumn('customers', 'marketing_consent', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      });
    }
    if (!table.marketing_consent_at) {
      await queryInterface.addColumn('customers', 'marketing_consent_at', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
    if (!table.marketing_consent_source) {
      await queryInterface.addColumn('customers', 'marketing_consent_source', {
        type: Sequelize.STRING(32),
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('customers', 'marketing_consent');
    await queryInterface.removeColumn('customers', 'marketing_consent_at');
    await queryInterface.removeColumn('customers', 'marketing_consent_source');
  },
};
