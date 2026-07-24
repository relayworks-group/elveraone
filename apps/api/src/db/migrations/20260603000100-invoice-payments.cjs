'use strict';

/**
 * Jira 5.3 — Mark invoice paid.
 *
 * `invoice_payments` records one row per payment received against an
 * invoice. Multiple payments per invoice are supported so we can
 * settle partials cleanly — sum(payments.amount) ≤ invoices.total.
 *
 * Each payment row links to a Journal (via `journal_id`) so the
 * accounting trail is queryable from either direction.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('invoice_payments', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      invoice_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      payment_date: { type: Sequelize.DATEONLY, allowNull: false },
      bank_account_id: { type: Sequelize.CHAR(26), allowNull: false },
      payment_method: { type: Sequelize.STRING(32), allowNull: true },
      reference: { type: Sequelize.STRING(255), allowNull: true },
      note: { type: Sequelize.TEXT, allowNull: true },
      journal_id: { type: Sequelize.CHAR(26), allowNull: true },
      recorded_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('invoice_payments', ['invoice_id', 'payment_date'], {
      name: 'invoice_payments_invoice_date_idx',
    });
    await queryInterface.addIndex('invoice_payments', ['workspace_id', 'payment_date'], {
      name: 'invoice_payments_workspace_date_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('invoice_payments');
  },
};
