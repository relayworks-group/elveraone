'use strict';

/**
 * Orders + order_items.
 *
 * An Order is created in `pending` state by the public checkout-session
 * endpoint. The Stripe webhook (separate ticket) flips it to `paid`,
 * `cancelled`, or `failed`.
 *
 * Line items snapshot product name / sku / unit_price / tax_rate so the
 * order remains stable even if the underlying product is edited or
 * deleted later. `product_id` is NULLable for the same reason —
 * historical orders survive product deletion.
 *
 * Idempotency: `(workspace_id, idempotency_key)` is uniquely indexed so a
 * replayed checkout-session POST always resolves to the same row.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('orders', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'RESTRICT', // never lose historical orders
      },

      status: {
        type: Sequelize.ENUM('pending', 'paid', 'cancelled', 'refunded', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      channel: {
        type: Sequelize.ENUM('storefront', 'pos', 'wholesale'),
        allowNull: false,
        defaultValue: 'storefront',
      },

      // ─── Contact ───
      contact_email: { type: Sequelize.STRING(255), allowNull: false },
      contact_name: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      contact_phone: { type: Sequelize.STRING(64), allowNull: true, defaultValue: null },

      // ─── Shipping ───
      // Free-form address snapshot — keeping the customer's exact input
      // means a country/postcode reformat in a later release never mutates
      // a historical order.
      shipping_address: { type: Sequelize.JSON, allowNull: false },

      // ─── Money (all DECIMAL(14,2), AUD) ───
      // `subtotal` is the pre-discount line sum. `total` is what Stripe
      // will charge: subtotal - discount + shipping. Tax is the GST
      // component embedded in the inclusive total when the workspace is
      // gst-registered (so total stays the customer-facing number).
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      discount_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      shipping_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.CHAR(3), allowNull: false, defaultValue: 'AUD' },

      // ─── Discount snapshot ───
      // FK is nullable — discount can be deleted later and the order
      // still keeps its record of what was applied. The snapshot column
      // stores code/type/value at apply-time for the receipt.
      discount_code_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        defaultValue: null,
        references: { model: 'discount_codes', key: 'id' },
        onDelete: 'SET NULL',
      },
      discount_code_snapshot: { type: Sequelize.JSON, allowNull: true, defaultValue: null },

      // ─── Stripe linkage ───
      stripe_session_id: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      stripe_payment_intent_id: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      stripe_checkout_url: { type: Sequelize.TEXT, allowNull: true, defaultValue: null },

      // ─── Idempotency ───
      // Plain user-provided key. Length cap matches the 255 max we accept
      // in the middleware. Unique with workspace_id.
      idempotency_key: { type: Sequelize.STRING(255), allowNull: false },

      paid_at: { type: Sequelize.DATE, allowNull: true, defaultValue: null },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      deleted_at: { type: Sequelize.DATE, allowNull: true, defaultValue: null },
    });

    await queryInterface.addIndex('orders', ['workspace_id', 'created_at'], {
      name: 'orders_workspace_created_idx',
    });
    await queryInterface.addIndex('orders', ['workspace_id', 'status'], {
      name: 'orders_workspace_status_idx',
    });
    // Idempotency: a replay of the same POST must resolve to the same
    // Order. Unique within a workspace.
    await queryInterface.addIndex('orders', ['workspace_id', 'idempotency_key'], {
      unique: true,
      name: 'orders_workspace_idempotency_uniq',
    });
    await queryInterface.addIndex('orders', ['stripe_session_id'], {
      name: 'orders_stripe_session_idx',
    });

    await queryInterface.createTable('order_items', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'RESTRICT',
      },
      order_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'orders', key: 'id' },
        onDelete: 'CASCADE',
      },
      // NULLable so a product deletion doesn't break historical orders.
      product_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
        defaultValue: null,
        references: { model: 'products', key: 'id' },
        onDelete: 'SET NULL',
      },

      // ─── Snapshots ───
      product_name: { type: Sequelize.STRING(255), allowNull: false },
      product_sku: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      image_url: { type: Sequelize.STRING(1024), allowNull: true, defaultValue: null },

      qty: { type: Sequelize.INTEGER, allowNull: false },
      unit_price: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      line_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      tax_rate: { type: Sequelize.DECIMAL(5, 2), allowNull: true, defaultValue: null },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('order_items', ['order_id'], {
      name: 'order_items_order_idx',
    });
    await queryInterface.addIndex('order_items', ['workspace_id', 'product_id'], {
      name: 'order_items_workspace_product_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('order_items');
    await queryInterface.dropTable('orders');
  },
};
