'use strict';

/**
 * Payroll: leave balances + STP lodgement state (Jira 9.x follow-up).
 *
 * - staff_members gains running leave balances (in hours) that accrue when a
 *   pay run is processed. Annual (4 weeks/yr) and personal/sick (2 weeks/yr)
 *   accrue pro-rata against the ordinary hours paid each period.
 * - payruns gains a Single Touch Payroll lodgement state. Processing a run
 *   makes it 'pending'; finalising (mark-paid) or an explicit lodge marks it
 *   'lodged'. The actual transmission to the ATO SBR gateway is a future
 *   external integration — this models the lodgement lifecycle locally.
 *
 * Year-to-date figures are derived from payrun_items at read time (no column).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('staff_members', 'annual_leave_balance', {
      type: Sequelize.DECIMAL(8, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn('staff_members', 'sick_leave_balance', {
      type: Sequelize.DECIMAL(8, 2),
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn('payruns', 'stp_status', {
      type: Sequelize.ENUM('not_lodged', 'pending', 'lodged'),
      allowNull: false,
      defaultValue: 'not_lodged',
    });
    await queryInterface.addColumn('payruns', 'stp_lodged_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('staff_members', 'annual_leave_balance');
    await queryInterface.removeColumn('staff_members', 'sick_leave_balance');
    await queryInterface.removeColumn('payruns', 'stp_status');
    await queryInterface.removeColumn('payruns', 'stp_lodged_at');
  },
};
