'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_segment_members', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      segment_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'customer_segments', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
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

    // A customer appears at most once in a given static segment.
    await queryInterface.addIndex('customer_segment_members', ['segment_id', 'customer_id'], {
      name: 'customer_segment_members_segment_customer_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customer_segment_members');
  },
};
