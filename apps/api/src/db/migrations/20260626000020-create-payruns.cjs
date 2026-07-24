'use strict';

/**
 * Pay runs (Jira 9.2–9.4).
 *
 *  - `payruns` — a pay period. status: draft → processed → paid. Totals
 *    (gross / PAYG tax / super / net) are the sum of the item lines.
 *
 *  - `payrun_items` — one line per staff member: hours (hourly staff), and
 *    the calculated gross / tax / super / net (see payroll-tax.js).
 *
 * Processing posts DR Wages / DR Super Expense / CR PAYG Payable / CR Super
 * Payable / CR Wages Payable; marking paid moves Wages Payable → Bank (9.4).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('payruns', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      pay_number: { type: Sequelize.STRING(64), allowNull: false },
      period_start: { type: Sequelize.DATEONLY, allowNull: false },
      period_end: { type: Sequelize.DATEONLY, allowNull: false },
      payment_date: { type: Sequelize.DATEONLY, allowNull: false },
      pay_frequency: {
        type: Sequelize.ENUM('weekly', 'fortnightly', 'monthly'),
        allowNull: false,
        defaultValue: 'fortnightly',
      },
      status: {
        type: Sequelize.ENUM('draft', 'processed', 'paid'),
        allowNull: false,
        defaultValue: 'draft',
      },
      gross_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      super_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      net_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      notes: { type: Sequelize.TEXT, allowNull: true },
      processed_at: { type: Sequelize.DATE, allowNull: true },
      paid_at: { type: Sequelize.DATE, allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('payruns', ['workspace_id', 'payment_date'], {
      name: 'payruns_workspace_paydate_idx',
    });

    await queryInterface.createTable('payrun_items', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      payrun_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'payruns', key: 'id' },
        onDelete: 'CASCADE',
      },
      staff_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'staff_members', key: 'id' },
        onDelete: 'SET NULL',
      },
      staff_name: { type: Sequelize.STRING(255), allowNull: false },
      hours: { type: Sequelize.DECIMAL(6, 2), allowNull: true },
      gross: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      super_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      net: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('payrun_items', ['workspace_id', 'payrun_id'], {
      name: 'payrun_items_workspace_payrun_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('payrun_items');
    await queryInterface.dropTable('payruns');
  },
};
