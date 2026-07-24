'use strict';

/**
 * Schema cleanup after the products redesign:
 *
 *   - DROP products.cost_price            — cost is sourced per-PO (weighted
 *                                           average), never edited on the row.
 *   - DROP products.is_active             — superseded by the three
 *                                           visible_* channel flags.
 *   - DROP products_workspace_active_idx  — indexed the removed column.
 *   - DROP product_variations.cost_price  — same reasoning as the parent.
 *   - ADD  per-channel indexes so the storefront / POS / wholesale lists
 *          stay fast now that visibility is the primary filter.
 *
 * The down() restores the columns (nullable / default) and the old index so
 * the migration is reversible, but does NOT restore data — cost history and
 * the is_active values are gone once this runs forward.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Drop the stale index first — it references is_active.
    await queryInterface.removeIndex('products', 'products_workspace_active_idx');

    await queryInterface.removeColumn('products', 'cost_price');
    await queryInterface.removeColumn('products', 'is_active');
    await queryInterface.removeColumn('product_variations', 'cost_price');

    // Channel-scoped list indexes (workspace_id leads every query).
    await queryInterface.addIndex('products', ['workspace_id', 'visible_website'], {
      name: 'products_workspace_website_idx',
    });
    await queryInterface.addIndex('products', ['workspace_id', 'visible_pos'], {
      name: 'products_workspace_pos_idx',
    });
    await queryInterface.addIndex('products', ['workspace_id', 'visible_wholesale'], {
      name: 'products_workspace_wholesale_idx',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('products', 'products_workspace_website_idx');
    await queryInterface.removeIndex('products', 'products_workspace_pos_idx');
    await queryInterface.removeIndex('products', 'products_workspace_wholesale_idx');

    await queryInterface.addColumn('product_variations', 'cost_price', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });
    await queryInterface.addColumn('products', 'is_active', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
    await queryInterface.addColumn('products', 'cost_price', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    });

    await queryInterface.addIndex('products', ['workspace_id', 'is_active'], {
      name: 'products_workspace_active_idx',
    });
  },
};
