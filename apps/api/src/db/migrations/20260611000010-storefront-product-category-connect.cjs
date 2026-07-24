'use strict';

/**
 * Storefront ↔ catalogue connection pass.
 *
 *   1. `categories.image_url`: category cards on the public storefront
 *      (and the `categories` block in the page editor) render a real
 *      image instead of a flat gradient placeholder.
 *   2. `order_items.variation_id` / `variation_name`: checkout now
 *      resolves product variations (size/colour) — the order line
 *      snapshots WHICH variation was bought so receipts, packing and
 *      COGS stay accurate even if the variation is renamed or deleted.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('categories', 'image_url', {
      type: Sequelize.STRING(1024),
      allowNull: true,
    });

    await queryInterface.addColumn('order_items', 'variation_id', {
      type: Sequelize.CHAR(26),
      allowNull: true,
    });
    await queryInterface.addColumn('order_items', 'variation_name', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('order_items', 'variation_name');
    await queryInterface.removeColumn('order_items', 'variation_id');
    await queryInterface.removeColumn('categories', 'image_url');
  },
};
