'use strict';

/**
 * Super contributions (Jira 9.5). A per-fund obligation to remit accrued
 * super. The super was already credited to Super Payable as each pay run was
 * processed; this record tracks what's owed to a fund for a quarter. Marking it
 * paid posts DR Super Payable / CR Cash at Bank (source_type 'super_payment').
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('super_contributions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      fund_name: { type: Sequelize.STRING(120), allowNull: false },
      quarter: { type: Sequelize.STRING(20), allowNull: true },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: { type: Sequelize.ENUM('accrued', 'paid'), allowNull: false, defaultValue: 'accrued' },
      paid_date: { type: Sequelize.DATEONLY, allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('super_contributions', ['workspace_id', 'status'], {
      name: 'super_contributions_workspace_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('super_contributions');
  },
};
