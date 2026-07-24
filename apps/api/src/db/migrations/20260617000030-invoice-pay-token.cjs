'use strict';

const { randomBytes } = require('node:crypto');

/**
 * `pay_token` on invoices — the unguessable handle for the public "Pay now"
 * link in invoice emails. Existing invoices are backfilled with a token so old
 * invoices are payable too.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('invoices');
    if (!table.pay_token) {
      await queryInterface.addColumn('invoices', 'pay_token', {
        type: Sequelize.CHAR(32),
        allowNull: true,
        unique: true,
      });
    }
    const [rows] = await queryInterface.sequelize.query(
      'SELECT id FROM invoices WHERE pay_token IS NULL',
    );
    for (const { id } of rows) {
      await queryInterface.sequelize.query('UPDATE invoices SET pay_token = ? WHERE id = ?', {
        replacements: [randomBytes(16).toString('hex'), id],
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('invoices', 'pay_token');
  },
};
