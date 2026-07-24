'use strict';

/**
 * Extend discount targeting beyond `applies_to: all | category | product`.
 *
 *   - Adds `tag` to the `applies_to` set (stored as a plain VARCHAR rather
 *     than a MySQL ENUM so future values don't require ALTER TYPE migrations).
 *   - Adds three JSON columns holding the actual target lists:
 *       scope_product_ids   ULID[]  — used when applies_to = 'product'
 *       scope_category_ids  ULID[]  — used when applies_to = 'category'
 *       scope_tags          string[] — used when applies_to = 'tag'
 *
 * The discount math (which line items are eligible, and how the discount
 * value applies to that subset) runs server-side at validate / checkout
 * time — see EPIC 4. This story persists the scope and the helper.
 *
 * Note on the existing column type: the original migration already declared
 * applies_to as VARCHAR(20) with an app-side default of 'all', so adding the
 * 'tag' value is purely an application-schema change (no ALTER COLUMN).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'scope_product_ids', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'scope_category_ids', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'scope_tags', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('discount_codes', 'scope_product_ids');
    await queryInterface.removeColumn('discount_codes', 'scope_category_ids');
    await queryInterface.removeColumn('discount_codes', 'scope_tags');
  },
};
