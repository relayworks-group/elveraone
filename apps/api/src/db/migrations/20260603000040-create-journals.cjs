'use strict';

/**
 * Journals + journal_entries.
 *
 * A `journals` row is the header (date, memo, source). `journal_entries`
 * are the debit/credit lines — many per journal, must net to zero.
 *
 * Idempotent posting: the UNIQUE index on
 * `(workspace_id, source_type, source_id)` guarantees that posting the
 * "sale" journal for the same order id twice raises a duplicate-key
 * error. The webhook handler catches this and treats it as "already
 * posted, do nothing".
 *
 * Append-only by convention — the posting service never updates a
 * journal row in place; corrections go via a reversing journal (a new
 * row whose entries are the inverse). That keeps history auditable for
 * BAS.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('journals', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'RESTRICT',
      },

      // Posting date — DATEONLY because the BAS period only cares
      // about the day, not the time. Defaults to today when not given.
      date: { type: Sequelize.DATEONLY, allowNull: false },
      memo: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },

      // What generated this journal. `manual` is for hand-posted
      // adjustments via the admin UI; others are auto-generated.
      source_type: {
        type: Sequelize.ENUM(
          'order',
          'refund',
          'expense',
          'inventory_adjustment',
          'payroll',
          'manual',
        ),
        allowNull: false,
      },
      // ULID of the source row (Order, Refund, …) or NULL for manual.
      source_id: { type: Sequelize.CHAR(26), allowNull: true, defaultValue: null },

      // The user who initiated / approved the post. NULL when the
      // platform posted it (e.g. via the Stripe webhook).
      posted_by_user_id: { type: Sequelize.CHAR(26), allowNull: true, defaultValue: null },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // Idempotency guard for auto-posting (e.g. order paid).
    // A second attempt to post 'order'/<order_id> within the same
    // workspace raises a unique-violation; the caller treats that as
    // "already posted".
    await queryInterface.addIndex('journals', ['workspace_id', 'source_type', 'source_id'], {
      unique: true,
      name: 'journals_workspace_source_uniq',
    });
    await queryInterface.addIndex('journals', ['workspace_id', 'date'], {
      name: 'journals_workspace_date_idx',
    });

    await queryInterface.createTable('journal_entries', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'RESTRICT',
      },
      journal_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'journals', key: 'id' },
        // Cascade-delete entries with the journal — but the posting
        // service never deletes journals, so this only kicks in for
        // bulk fixtures / tests.
        onDelete: 'CASCADE',
      },
      account_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onDelete: 'RESTRICT',
      },

      // Each entry has exactly one of debit / credit > 0. The posting
      // service enforces this; we don't add a CHECK constraint because
      // MySQL's CHECK support is patchy across versions.
      debit: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      credit: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      description: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('journal_entries', ['journal_id'], {
      name: 'journal_entries_journal_idx',
    });
    await queryInterface.addIndex('journal_entries', ['workspace_id', 'account_id'], {
      name: 'journal_entries_workspace_account_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('journal_entries');
    await queryInterface.dropTable('journals');
  },
};
