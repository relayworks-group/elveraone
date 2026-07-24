'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'name', {
      type: Sequelize.STRING(255),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'start_date', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'customer_segment', {
      type: Sequelize.STRING(64),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('discount_codes', 'applies_to', {
      // 'all' | 'category' | 'product' — kept loose so we can grow later
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'all',
    });
    await queryInterface.addColumn('discount_codes', 'combinable', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await queryInterface.addColumn('discount_codes', 'channels', {
      // { storefront: bool, pos: bool, wholesale: bool }
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    // Extend the `type` enum to include free_shipping and bogo.
    await queryInterface.changeColumn('discount_codes', 'type', {
      type: Sequelize.ENUM('percentage', 'fixed', 'free_shipping', 'bogo'),
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('discount_codes', 'type', {
      type: Sequelize.ENUM('percentage', 'fixed'),
      allowNull: false,
    });
    await queryInterface.removeColumn('discount_codes', 'channels');
    await queryInterface.removeColumn('discount_codes', 'combinable');
    await queryInterface.removeColumn('discount_codes', 'applies_to');
    await queryInterface.removeColumn('discount_codes', 'customer_segment');
    await queryInterface.removeColumn('discount_codes', 'start_date');
    await queryInterface.removeColumn('discount_codes', 'name');
  },
};
