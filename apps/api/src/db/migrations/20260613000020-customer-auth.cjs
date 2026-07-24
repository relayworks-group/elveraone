'use strict';

/**
 * Customer (shopper) accounts — lets storefront visitors register, sign in,
 * and view their order history. Customers already exist as CRM rows created
 * from orders/newsletter/contact; these columns add optional credentials so
 * a shopper can claim and sign into that record.
 *
 * password_hash NULL = a CRM-only customer that has never set a password
 * (created by an order or newsletter signup). Such a row can still be
 * "claimed" later by registering with the same email.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('customers');
    if (!cols.password_hash) {
      await queryInterface.addColumn('customers', 'password_hash', {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }
    if (!cols.email_verified_at) {
      await queryInterface.addColumn('customers', 'email_verified_at', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
    if (!cols.last_login_at) {
      await queryInterface.addColumn('customers', 'last_login_at', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('customers', 'password_hash');
    await queryInterface.removeColumn('customers', 'email_verified_at');
    await queryInterface.removeColumn('customers', 'last_login_at');
  },
};
