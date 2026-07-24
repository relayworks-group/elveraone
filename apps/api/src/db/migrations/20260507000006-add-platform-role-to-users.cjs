'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'platform_role', {
      type: Sequelize.ENUM('user', 'platform_admin'),
      allowNull: false,
      defaultValue: 'user',
      after: 'current_workspace_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'platform_role');
  },
};
