'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('transactions', {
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
      journal_entry_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'journal_entries', key: 'id' },
        onDelete: 'CASCADE',
      },
      // RESTRICT: an account cannot be deleted while transactions reference it.
      account_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'RESTRICT',
      },
      debit: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      credit: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      description: {
        type: Sequelize.STRING(500),
        allowNull: true,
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

    await queryInterface.addIndex('transactions', ['workspace_id', 'account_id'], {
      name: 'transactions_workspace_account_idx',
    });
    await queryInterface.addIndex('transactions', ['journal_entry_id'], {
      name: 'transactions_journal_entry_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('transactions');
  },
};
