'use strict';

/**
 * Invoices — Jira 5.1 (CRUD with line items + presigned attachments).
 *
 *   invoices            one row per invoice; carries customer, dates,
 *                       status, computed totals, attachments JSON.
 *   invoice_items       line items; each carries a `gst_status` so
 *                       BAS can be calculated per-line later (Jira 5.x
 *                       reports).
 *
 * Money columns are DECIMAL(14,2) for invoice totals and DECIMAL(12,2)
 * for line unit-rate, matching the convention in CLAUDE.md.
 *
 * `(workspace_id, invoice_number)` is the natural uniqueness constraint —
 * two workspaces can each have their own INV-0001 but a single workspace
 * can't reuse a number. Invoice numbers are case-sensitive strings (a
 * shop that prefers `2026-08-INV-0001` should be free to do so).
 *
 * Attachments live as a JSON array on `invoices.attachments` so the
 * API can return a complete invoice in a single SELECT. Each entry has
 * `{ key, name, type, size, url }` where the URL is the public S3 path
 * minted by the presign flow (purpose `invoice_attachment`).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('invoices', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      invoice_number: { type: Sequelize.STRING(64), allowNull: false },
      customer_name: { type: Sequelize.STRING(255), allowNull: false },
      customer_email: { type: Sequelize.STRING(255), allowNull: true },
      customer_address: { type: Sequelize.STRING(512), allowNull: true },
      issue_date: { type: Sequelize.DATEONLY, allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      terms: { type: Sequelize.STRING(64), allowNull: true },
      status: {
        // partial = paid_amount > 0 but < total. void = cancelled.
        type: Sequelize.ENUM('draft', 'sent', 'partial', 'paid', 'overdue', 'void'),
        allowNull: false,
        defaultValue: 'draft',
      },
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      gst_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      paid_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      bank_account_id: { type: Sequelize.CHAR(26), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      attachments: { type: Sequelize.JSON, allowNull: false, defaultValue: [] },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.addIndex('invoices', ['workspace_id', 'created_at'], {
      name: 'invoices_workspace_created_idx',
    });
    await queryInterface.addIndex('invoices', ['workspace_id', 'status'], {
      name: 'invoices_workspace_status_idx',
    });
    await queryInterface.addIndex('invoices', ['workspace_id', 'due_date'], {
      name: 'invoices_workspace_due_idx',
    });
    await queryInterface.addConstraint('invoices', {
      type: 'unique',
      fields: ['workspace_id', 'invoice_number'],
      name: 'invoices_workspace_number_unique',
    });

    await queryInterface.createTable('invoice_items', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      invoice_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      // Stable position the editor renders in. We renumber 0..N on
      // every save so deletes don't leave gaps.
      position: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      description: { type: Sequelize.STRING(512), allowNull: false },
      quantity: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 1 },
      rate: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      // AU GST classifications. The new design only uses gst / gst_free
      // but we model all four BAS-relevant statuses so reports don't
      // require another migration later.
      gst_status: {
        type: Sequelize.ENUM('gst', 'gst_free', 'input_taxed', 'export'),
        allowNull: false,
        defaultValue: 'gst',
      },
      gst_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('invoice_items', ['invoice_id', 'position'], {
      name: 'invoice_items_invoice_position_idx',
    });
    await queryInterface.addIndex('invoice_items', ['workspace_id'], {
      name: 'invoice_items_workspace_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('invoice_items');
    await queryInterface.dropTable('invoices');
  },
};
