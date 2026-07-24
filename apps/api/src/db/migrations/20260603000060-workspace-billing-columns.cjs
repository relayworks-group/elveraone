'use strict';

/**
 * Wire workspaces to Stripe Billing.
 *
 * The Workspace model already has `plan`, `subscription_status`,
 * `current_period_end`, `trial_ends_at` (created in the initial
 * workspaces migration). This adds:
 *
 *   - stripe_customer_id      — the Stripe Customer for this workspace
 *   - stripe_subscription_id  — the current Subscription (NULL when
 *                               cancelled / no active sub)
 *   - stripe_price_id         — the price the current sub is on
 *                               (drives plan tier + product_limit)
 *   - product_limit           — derived from plan tier; cached on the
 *                               row so feature-gate checks don't have
 *                               to recompute from price config
 *
 * Also widens the `subscription_status` ENUM to include every value
 * Stripe actually sends (`trialing`, `incomplete`,
 * `incomplete_expired`, `unpaid`, `paused`). The previous ENUM only
 * accepted the three end-states — writes from the webhook handlers
 * would have failed for `trialing` workspaces, which is the very
 * first state we want to record.
 *
 * Forward-only. The tables have rows in dev but no Stripe linkage
 * has been written yet, so widening the ENUM is safe.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('workspaces', 'stripe_customer_id', {
      type: Sequelize.STRING(64),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('workspaces', 'stripe_subscription_id', {
      type: Sequelize.STRING(64),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('workspaces', 'stripe_price_id', {
      type: Sequelize.STRING(64),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('workspaces', 'product_limit', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });

    // Widen the status ENUM to cover every value Stripe sends.
    await queryInterface.changeColumn('workspaces', 'subscription_status', {
      type: Sequelize.ENUM(
        'trialing',
        'active',
        'past_due',
        'unpaid',
        'canceled',
        'incomplete',
        'incomplete_expired',
        'paused',
      ),
      allowNull: true,
      defaultValue: null,
    });

    // Webhook handlers look up workspaces by these ids — index both
    // for sub-millisecond lookups. Customer id can in principle map to
    // one workspace per platform, so UNIQUE; subscription id is also
    // 1:1 and frequently NULL.
    await queryInterface.addIndex('workspaces', ['stripe_customer_id'], {
      unique: true,
      name: 'workspaces_stripe_customer_uniq',
    });
    await queryInterface.addIndex('workspaces', ['stripe_subscription_id'], {
      unique: true,
      name: 'workspaces_stripe_subscription_uniq',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('workspaces', 'workspaces_stripe_customer_uniq');
    await queryInterface.removeIndex('workspaces', 'workspaces_stripe_subscription_uniq');
    await queryInterface.removeColumn('workspaces', 'stripe_customer_id');
    await queryInterface.removeColumn('workspaces', 'stripe_subscription_id');
    await queryInterface.removeColumn('workspaces', 'stripe_price_id');
    await queryInterface.removeColumn('workspaces', 'product_limit');
    // ENUM shrink isn't reversed — leaving the wider domain in place
    // is harmless and a strict mirror would require a 3-step rewrite.
  },
};
