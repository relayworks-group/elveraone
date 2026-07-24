'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('workspace_invites', {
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
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      role: {
        type: Sequelize.ENUM('admin', 'member', 'viewer'),
        allowNull: false,
        defaultValue: 'member',
      },
      invited_by: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      token: {
        type: Sequelize.STRING(64),
        allowNull: false,
        unique: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'accepted', 'expired'),
        allowNull: false,
        defaultValue: 'pending',
      },
      expires_at: {
        type: Sequelize.DATE,
        allowNull: false,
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

    await queryInterface.addIndex('workspace_invites', ['workspace_id', 'email', 'status'], {
      name: 'workspace_invites_ws_email_status',
    });
    await queryInterface.addIndex('workspace_invites', ['token'], {
      unique: true,
      name: 'workspace_invites_token_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('workspace_invites');
  },
};
