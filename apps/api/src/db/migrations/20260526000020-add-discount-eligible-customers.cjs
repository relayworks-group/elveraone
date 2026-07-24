'use strict';

/**
 * Manual customer eligibility list — restricts a discount to a hand-picked
 * set of customers. Stored as a JSON array of email addresses (always
 * lower-cased server-side on write).
 *
 *   - Empty / null  → no restriction (every customer is eligible)
 *   - Non-empty     → checkout must match the customer's email (case-
 *                     insensitive) against this list, else 'not_eligible'
 *
 * v1 storage: plain emails. When the CRM Customer entity lands, this can
 * be widened to JSON of { customer_id?, email? } shapes without a column
 * type change.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'eligible_customer_emails', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('discount_codes', 'eligible_customer_emails');
  },
};
