'use strict';

/**
 * Per-customer usage limits on a discount.
 *
 *   per_customer_rule:
 *     'unlimited'           — no per-customer cap (default; preserves current behaviour)
 *     'once_per_customer'   — each customer may redeem only once, ever
 *     'once_per_n_days'     — at most once in a rolling window of N days
 *     'once_per_n_orders'   — at most once in the customer's last N orders
 *
 *   per_customer_window_days   — N for the 'once_per_n_days' rule
 *   per_customer_window_orders — N for the 'once_per_n_orders' rule
 *
 * Enforcement at validate + finalisation (Epic 4 work). The schema +
 * editor land now so the data is captured for every discount created
 * before the checkout enforcer exists; existing rows default to 'unlimited'
 * = today's behaviour.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'per_customer_rule', {
      type: Sequelize.STRING(32),
      allowNull: false,
      defaultValue: 'unlimited',
    });
    await queryInterface.addColumn('discount_codes', 'per_customer_window_days', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'per_customer_window_orders', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('discount_codes', 'per_customer_window_orders');
    await queryInterface.removeColumn('discount_codes', 'per_customer_window_days');
    await queryInterface.removeColumn('discount_codes', 'per_customer_rule');
  },
};
