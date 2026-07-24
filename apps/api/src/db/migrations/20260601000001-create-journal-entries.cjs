'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('journal_entries', {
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
      entry_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      memo: {
        type: Sequelize.STRING(500),
        allowNull: true,
      },
      // Which domain event produced this entry. `manual` = user-authored journal.
      source_type: {
        type: Sequelize.ENUM('sale', 'expense', 'purchase_receipt', 'invoice', 'manual'),
        allowNull: false,
        defaultValue: 'manual',
      },
      // Id of the source row (order/expense/purchase_order/invoice). NULL for manual.
      source_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
      },
      basis: {
        type: Sequelize.ENUM('cash', 'accrual'),
        allowNull: false,
        defaultValue: 'accrual',
      },
      status: {
        type: Sequelize.ENUM('posted', 'void'),
        allowNull: false,
        defaultValue: 'posted',
      },
      created_by: {
        type: Sequelize.CHAR(26),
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

    // Replay-dedupe: at most one posted entry per (source_type, source_id).
    // MySQL treats NULL as distinct, so multiple `manual` (source_id NULL) rows are allowed.
    await queryInterface.addIndex('journal_entries', ['workspace_id', 'source_type', 'source_id'], {
      name: 'journal_entries_source_unique',
      unique: true,
    });
    await queryInterface.addIndex('journal_entries', ['workspace_id', 'entry_date'], {
      name: 'journal_entries_workspace_date_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('journal_entries');
  },
};
