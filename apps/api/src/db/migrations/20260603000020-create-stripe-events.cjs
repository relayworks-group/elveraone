'use strict';

/**
 * `stripe_events` — append-only event log for inbound Stripe webhooks.
 *
 * The `id` column holds the Stripe event id (`evt_…`) as a UNIQUE PRIMARY
 * KEY. The webhook handler attempts to insert before doing any work; a
 * duplicate-key error means the event has already been processed
 * (or is being processed by a parallel delivery), and the handler
 * returns 200 without re-running side-effects.
 *
 * Payload is the verified event object as JSON for replay / audit. We
 * never trust this for routing decisions outside of dispatch — Stripe's
 * webhook signature guarantees the bytes are authentic.
 *
 * Platform-level table — Stripe events arrive before we know which
 * workspace they belong to. The handlers route to a workspace via the
 * Order's `stripe_session_id`.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stripe_events', {
      id: { type: Sequelize.STRING(64), primaryKey: true, allowNull: false },
      type: { type: Sequelize.STRING(64), allowNull: false },
      payload: { type: Sequelize.JSON, allowNull: false },

      // Lifecycle.
      received_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      processed_at: { type: Sequelize.DATE, allowNull: true, defaultValue: null },

      // Free-form failure marker. Cleared on a successful retry. We don't
      // table-level-LOCK the row during processing — the unique PK is the
      // race guard, and processing is idempotent on the application side
      // (e.g. `orders.status = 'paid'` is a no-op if already 'paid').
      error: { type: Sequelize.TEXT, allowNull: true, defaultValue: null },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('stripe_events', ['type', 'received_at'], {
      name: 'stripe_events_type_received_idx',
    });
    await queryInterface.addIndex('stripe_events', ['processed_at'], {
      name: 'stripe_events_processed_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('stripe_events');
  },
};
