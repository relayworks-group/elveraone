'use strict';

/**
 * Automatic vs manual discount trigger.
 *
 *   'manual'    → customer must enter the code at checkout (today's
 *                 behaviour and the default for back-compat).
 *   'automatic' → checkout applies the code itself whenever its
 *                 conditions are met. The customer never sees or types the
 *                 code (it's still stored for internal identification).
 *
 * Both triggers still respect scope, customer eligibility, combinability,
 * channels, and usage limits — trigger only controls *when* the code is
 * considered.
 *
 * Stored as VARCHAR(20) (not MySQL ENUM) so future values like 'scheduled'
 * or 'segment' don't require ALTER TYPE migrations.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'trigger', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'manual',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('discount_codes', 'trigger');
  },
};
