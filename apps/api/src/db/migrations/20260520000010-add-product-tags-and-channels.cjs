'use strict';

/**
 * Add Shopify-style tags + per-channel visibility to products.
 *
 *   tags             JSON array of strings — drives storefront collections
 *                    and filter chips (e.g. "Bestseller", "New arrival").
 *   visible_website  boolean — show on public storefront.
 *   visible_pos      boolean — available at counter / POS app.
 *   visible_wholesale boolean — appears in wholesale B2B price lists.
 *
 * Backfill: `is_active=true` → all three channels on. `is_active=false` →
 * all three off. This matches the previous behaviour where one flag toggled
 * visibility everywhere. Future writes route through the channel toggles;
 * `is_active` stays for back-compat (derived from "any channel on").
 *
 * Cost price intentionally NOT touched — it stays on the products row for
 * legacy data, but the editor no longer exposes it. Cost goes through PO.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('products', 'tags', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('products', 'visible_website', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
    await queryInterface.addColumn('products', 'visible_pos', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
    await queryInterface.addColumn('products', 'visible_wholesale', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });

    // Backfill from the legacy is_active flag.
    await queryInterface.sequelize.query(
      `UPDATE products
       SET visible_website   = is_active,
           visible_pos       = is_active,
           visible_wholesale = 0
       WHERE deleted_at IS NULL`,
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('products', 'tags');
    await queryInterface.removeColumn('products', 'visible_website');
    await queryInterface.removeColumn('products', 'visible_pos');
    await queryInterface.removeColumn('products', 'visible_wholesale');
  },
};
