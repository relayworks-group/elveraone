'use strict';

/**
 * Stripe Connect linkage for storefront payments (ADR 0001). Each workspace
 * (store) gets its own connected account; storefront checkout routes funds
 * there via destination charges. These columns are the platform's source of
 * truth for whether a store can accept payments yet.
 *
 * Distinct from the existing subscription-billing columns
 * (stripe_customer_id / stripe_subscription_id), which are Elvera billing the
 * merchant — these are the merchant billing their own shoppers.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('workspaces');
    const add = async (name, spec) => {
      if (!cols[name]) await queryInterface.addColumn('workspaces', name, spec);
    };
    await add('stripe_account_id', { type: Sequelize.STRING(64), allowNull: true, defaultValue: null });
    await add('stripe_charges_enabled', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    await add('stripe_details_submitted', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    await add('stripe_payouts_enabled', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    await add('stripe_connect_onboarded_at', { type: Sequelize.DATE, allowNull: true, defaultValue: null });
  },

  async down(queryInterface) {
    for (const c of [
      'stripe_account_id',
      'stripe_charges_enabled',
      'stripe_details_submitted',
      'stripe_payouts_enabled',
      'stripe_connect_onboarded_at',
    ]) {
      await queryInterface.removeColumn('workspaces', c);
    }
  },
};
