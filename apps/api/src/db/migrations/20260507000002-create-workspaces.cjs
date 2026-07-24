'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('workspaces', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      slug: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      plan: {
        type: Sequelize.ENUM('trial', 'starter', 'pro', 'enterprise'),
        allowNull: false,
        defaultValue: 'trial',
      },
      subscription_status: {
        type: Sequelize.ENUM('active', 'past_due', 'canceled'),
        allowNull: true,
        defaultValue: null,
      },
      current_period_end: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      trial_ends_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
      },
      updated_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'),
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('workspaces');
  },
};
