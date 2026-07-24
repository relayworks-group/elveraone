'use strict';

/**
 * Jira 5.2 — Send invoice by email.
 *
 * Two changes:
 *   1. `invoice_events` table: append-only ledger of invoice lifecycle
 *      events (sent, paid, voided, etc.). One row per event. We don't
 *      reuse a generic `audit_log` because the rebuild plan has audit
 *      log scoped as its own ticket — `invoice_events` stays narrow
 *      and indexable.
 *   2. `invoices.sent_at` / `sent_count` / `last_sent_to`: cached on
 *      the invoice itself so the list view can render "Sent 2 days
 *      ago to ap@x.com" without joining to the event table on every
 *      page load.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('invoices', 'sent_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('invoices', 'last_sent_to', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
    await queryInterface.addColumn('invoices', 'sent_count', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });

    await queryInterface.createTable('invoice_events', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      invoice_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      // Append-only event vocabulary. Extend as new ticket-spec'd
      // transitions land (mark_paid, voided, refunded, …).
      event_type: {
        type: Sequelize.ENUM('sent', 'resent', 'viewed', 'paid', 'voided'),
        allowNull: false,
      },
      // The actor who triggered the event. Nullable because some
      // events are system-driven (e.g. a future "overdue" sweep).
      actor_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      // Free-form per-event payload. For `sent`: { to, subject,
      // message_id, attached_pdf_name }. For `paid`: { amount,
      // bank_account_id }. Keep it shallow.
      payload: { type: Sequelize.JSON, allowNull: false, defaultValue: {} },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('invoice_events', ['invoice_id', 'created_at'], {
      name: 'invoice_events_invoice_created_idx',
    });
    await queryInterface.addIndex('invoice_events', ['workspace_id', 'event_type', 'created_at'], {
      name: 'invoice_events_workspace_type_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('invoice_events');
    await queryInterface.removeColumn('invoices', 'sent_count');
    await queryInterface.removeColumn('invoices', 'last_sent_to');
    await queryInterface.removeColumn('invoices', 'sent_at');
  },
};
