'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('discount_codes', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      code: { type: Sequelize.STRING(64), allowNull: false },
      type: {
        // 'percentage' = N% off; 'fixed' = N$ off
        type: Sequelize.ENUM('percentage', 'fixed'),
        allowNull: false,
      },
      value: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      minimum_order: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      usage_limit: { type: Sequelize.INTEGER, allowNull: true, defaultValue: null },
      times_used: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      expiry_date: { type: Sequelize.DATEONLY, allowNull: true, defaultValue: null },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      description: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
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

    // Workspace-scoped list (default ordering by creation)
    await queryInterface.addIndex('discount_codes', ['workspace_id', 'created_at'], {
      name: 'discount_codes_workspace_created_idx',
    });

    // Code uniqueness within a workspace. Codes are normalised to uppercase
    // server-side before insert so 'SAVE20' and 'save20' collide.
    await queryInterface.addIndex('discount_codes', ['workspace_id', 'code'], {
      name: 'discount_codes_workspace_code_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('discount_codes');
  },
};
