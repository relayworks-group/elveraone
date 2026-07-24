'use strict';

/**
 * Add the `free_gift` discount type.
 *
 * Config:
 *   - reuses `minimum_order` as the spend threshold
 *   - `gift_product_ids` (JSON array) — one or more product (or future
 *     variation) ids; the checkout picks the first in-stock one
 *   - `gift_quantity`   (INTEGER, default 1)
 *
 * The MySQL ENUM on `discount_codes.type` is widened to include 'free_gift'.
 * Using `changeColumn` here so Sequelize regenerates the column with the
 * new ENUM value list; existing rows are unaffected.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('discount_codes', 'type', {
      type: Sequelize.ENUM('percentage', 'fixed', 'free_shipping', 'bogo', 'free_gift'),
      allowNull: false,
    });

    await queryInterface.addColumn('discount_codes', 'gift_product_ids', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'gift_quantity', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 1,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('discount_codes', 'gift_quantity');
    await queryInterface.removeColumn('discount_codes', 'gift_product_ids');
    // Restore the narrower ENUM. Any rows already set to 'free_gift' would
    // block this — caller is responsible for migrating them first.
    await queryInterface.changeColumn('discount_codes', 'type', {
      type: Sequelize.ENUM('percentage', 'fixed', 'free_shipping', 'bogo'),
      allowNull: false,
    });
  },
};
