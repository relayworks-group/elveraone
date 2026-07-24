'use strict';

/**
 * Customer CRUD (Jira 6.x).
 *
 * Customers are workspace-scoped contacts that the storefront orders +
 * invoices match into by email. `total_spent` and `orders_count` are
 * cached on the row (so the list view doesn't have to JOIN+SUM on every
 * page load) and recomputed from the orders table by
 * `customerService.recomputeStats`.
 *
 * `(workspace_id, email)` is unique — a workspace can't have two
 * customers with the same email. Orders link to customers loosely (by
 * matching `orders.contact_email` against `customers.email`) so we
 * don't need a destructive FK migration on the existing orders table.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customers', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(255), allowNull: false },
      email: { type: Sequelize.STRING(255), allowNull: false },
      phone: { type: Sequelize.STRING(64), allowNull: true },
      company: { type: Sequelize.STRING(255), allowNull: true },
      // Free-form structured address. We keep it JSON (rather than
      // flattening into columns) because invoices already carry their
      // own address fields and we don't want CRM-vs-AR drift.
      address: { type: Sequelize.JSON, allowNull: false, defaultValue: {} },
      city: { type: Sequelize.STRING(120), allowNull: true },
      // Loose classifier — retail vs wholesale changes pricing rules
      // and email cadence; we store the raw enum and let the editor
      // surface it as a tabbed filter.
      segment: {
        type: Sequelize.ENUM('retail', 'wholesale'),
        allowNull: false,
        defaultValue: 'retail',
      },
      // Lifecycle status. `at_risk` is derived (90+ days since last
      // order with prior history); the editor can override.
      status: {
        type: Sequelize.ENUM('active', 'at_risk', 'churned'),
        allowNull: false,
        defaultValue: 'active',
      },
      // Tag array — segmentation handles in the campaigns module.
      tags: { type: Sequelize.JSON, allowNull: false, defaultValue: [] },
      source: {
        type: Sequelize.ENUM('website', 'referral', 'social', 'advertising', 'pos', 'import', 'other'),
        allowNull: true,
      },
      notes: { type: Sequelize.TEXT, allowNull: true },
      last_contact_date: { type: Sequelize.DATEONLY, allowNull: true },
      // ── Derived stats (rebuilt by recomputeStats) ──
      total_spent: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      orders_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      last_order_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.addIndex('customers', ['workspace_id', 'created_at'], {
      name: 'customers_workspace_created_idx',
    });
    await queryInterface.addIndex('customers', ['workspace_id', 'segment'], {
      name: 'customers_workspace_segment_idx',
    });
    await queryInterface.addIndex('customers', ['workspace_id', 'status'], {
      name: 'customers_workspace_status_idx',
    });
    await queryInterface.addConstraint('customers', {
      type: 'unique',
      fields: ['workspace_id', 'email'],
      name: 'customers_workspace_email_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customers');
  },
};
