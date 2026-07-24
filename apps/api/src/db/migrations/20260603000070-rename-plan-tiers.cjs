'use strict';

/**
 * Rename plan tiers + add user_limit.
 *
 * Old tiers: trial · starter · pro · enterprise
 * New tiers: trial · beginner · advanced · expert
 *
 * Mapping for any existing rows:
 *   starter    → beginner
 *   pro        → advanced
 *   enterprise → expert
 *   trial      → trial   (unchanged)
 *
 * Done in the standard three-step ENUM rewrite so the rename is safe
 * against any pre-existing rows: (1) widen the ENUM to include both
 * old and new values, (2) UPDATE rows to the new value, (3) shrink
 * the ENUM to only the new values.
 *
 * Also adds a `user_limit` column (cached on the row alongside the
 * existing `product_limit` so feature-gate checks don't re-resolve
 * the price → tier → limits chain on every request).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Step 1 — widen ENUM to accept both old and new values.
    await queryInterface.changeColumn('workspaces', 'plan', {
      type: Sequelize.ENUM(
        'trial',
        'starter',
        'pro',
        'enterprise',
        'beginner',
        'advanced',
        'expert',
      ),
      allowNull: false,
      defaultValue: 'trial',
    });

    // Step 2 — migrate any existing rows.
    await queryInterface.sequelize.query("UPDATE workspaces SET plan = 'beginner' WHERE plan = 'starter'");
    await queryInterface.sequelize.query("UPDATE workspaces SET plan = 'advanced' WHERE plan = 'pro'");
    await queryInterface.sequelize.query(
      "UPDATE workspaces SET plan = 'expert' WHERE plan = 'enterprise'",
    );

    // Step 3 — shrink ENUM to only the new values.
    await queryInterface.changeColumn('workspaces', 'plan', {
      type: Sequelize.ENUM('trial', 'beginner', 'advanced', 'expert'),
      allowNull: false,
      defaultValue: 'trial',
    });

    // user_limit — cached cap. NULL = no cap (the trial + expert tiers).
    await queryInterface.addColumn('workspaces', 'user_limit', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('workspaces', 'user_limit');
    // Reverse the rename. Mirror of the up's three-step.
    await queryInterface.changeColumn('workspaces', 'plan', {
      type: Sequelize.ENUM(
        'trial',
        'starter',
        'pro',
        'enterprise',
        'beginner',
        'advanced',
        'expert',
      ),
      allowNull: false,
      defaultValue: 'trial',
    });
    await queryInterface.sequelize.query("UPDATE workspaces SET plan = 'starter' WHERE plan = 'beginner'");
    await queryInterface.sequelize.query("UPDATE workspaces SET plan = 'pro' WHERE plan = 'advanced'");
    await queryInterface.sequelize.query(
      "UPDATE workspaces SET plan = 'enterprise' WHERE plan = 'expert'",
    );
    await queryInterface.changeColumn('workspaces', 'plan', {
      type: Sequelize.ENUM('trial', 'starter', 'pro', 'enterprise'),
      allowNull: false,
      defaultValue: 'trial',
    });
  },
};
