'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('super_contributions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      staff_member_id: { type: Sequelize.CHAR(26), allowNull: false },
      payrun_id: { type: Sequelize.CHAR(26), allowNull: true },
      quarter: { type: Sequelize.STRING(10), allowNull: true },
      period_start: { type: Sequelize.DATEONLY, allowNull: true },
      period_end: { type: Sequelize.DATEONLY, allowNull: true },
      amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      fund_name: { type: Sequelize.STRING(255), allowNull: true },
      status: {
        type: Sequelize.ENUM('accrued', 'paid'),
        allowNull: false,
        defaultValue: 'accrued',
      },
      paid_date: { type: Sequelize.DATEONLY, allowNull: true },
      journal_entry_id: { type: Sequelize.CHAR(26), allowNull: true },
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

    await queryInterface.addIndex('super_contributions', ['workspace_id', 'status'], {
      name: 'super_contributions_workspace_status_idx',
    });
    await queryInterface.addIndex('super_contributions', ['workspace_id', 'staff_member_id'], {
      name: 'super_contributions_workspace_staff_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('super_contributions');
  },
};
