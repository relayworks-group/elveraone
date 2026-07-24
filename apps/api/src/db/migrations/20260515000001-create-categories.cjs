'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categories', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(120), allowNull: false },
      slug: { type: Sequelize.STRING(140), allowNull: false },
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
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    // List queries — workspace scope, sorted by name
    await queryInterface.addIndex('categories', ['workspace_id', 'name'], {
      name: 'categories_workspace_name_idx',
    });

    // Slug uniqueness within a workspace
    await queryInterface.addIndex('categories', ['workspace_id', 'slug'], {
      name: 'categories_workspace_slug_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('categories');
  },
};
