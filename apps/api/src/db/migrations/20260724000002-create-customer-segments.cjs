'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_segments', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.STRING(500), allowNull: true, defaultValue: null },
      kind: { type: Sequelize.ENUM('dynamic', 'static'), allowNull: false, defaultValue: 'dynamic' },
      criteria: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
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

    await queryInterface.addIndex('customer_segments', ['workspace_id', 'created_at'], {
      name: 'customer_segments_workspace_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customer_segments');
  },
};
