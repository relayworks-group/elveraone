'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('products', 'sale_price', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('products', 'images', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('products', 'low_stock_threshold', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('products', 'low_stock_threshold');
    await queryInterface.removeColumn('products', 'images');
    await queryInterface.removeColumn('products', 'sale_price');
  },
};
