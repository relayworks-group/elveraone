'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('workspace_members', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      user_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      role: {
        type: Sequelize.ENUM('owner', 'admin', 'member', 'viewer'),
        allowNull: false,
        defaultValue: 'member',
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
      deleted_at: {
        type: Sequelize.DATE(6),
        allowNull: true,
        defaultValue: null,
      },
    });

    await queryInterface.addIndex('workspace_members', ['workspace_id', 'user_id'], {
      unique: true,
      name: 'workspace_members_ws_user_unique',
      where: { deleted_at: null },
    });
    await queryInterface.addIndex('workspace_members', ['user_id'], { name: 'workspace_members_user_id' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('workspace_members');
  },
};
