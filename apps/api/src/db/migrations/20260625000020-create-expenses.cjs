'use strict';

/**
 * Expenses (Jira 8.3). A recorded business cost with an optional scanned
 * receipt. Posting the expense books:
 *   DR expense account (5xxx)  ex-GST
 *   DR GST Paid                embedded GST (unless gst_free / not registered)
 *   CR paid-from account       total (Bank when paid, Accounts Payable when a bill)
 *
 * `total` is GST-inclusive. `account_id` picks the expense bucket, defaulting
 * to Operating Expenses; `paid_from_account_id` picks the funding account,
 * defaulting to Cash at Bank. Both are validated against the workspace chart
 * by the posting service. Soft-deletable so a reversed expense keeps its trail.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('expenses', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      payee: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.STRING(500), allowNull: true },
      category: { type: Sequelize.STRING(64), allowNull: true },
      date: { type: Sequelize.DATEONLY, allowNull: false },
      total: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      gst_free: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      account_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'SET NULL',
      },
      paid_from_account_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'SET NULL',
      },
      attachments: { type: Sequelize.JSON, allowNull: false, defaultValue: [] },
      reference: { type: Sequelize.STRING(255), allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.addIndex('expenses', ['workspace_id', 'date'], {
      name: 'expenses_workspace_date_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('expenses');
  },
};
