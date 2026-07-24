'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Parent flags — products that have variations
    await queryInterface.addColumn('products', 'has_variations', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await queryInterface.addColumn('products', 'variation_type', {
      // 'size' | 'color' | 'size_color' — kept loose so we can add more later
      type: Sequelize.STRING(20),
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.createTable('product_variations', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      // Denormalised for fast workspace-scoped queries and tenancy isolation
      // defence in depth (every list goes through workspace_id).
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      product_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      sku: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      size: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      color: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      // Match the parent product's naming convention:
      //   price       = selling price
      //   sale_price  = optional discounted selling price (must be ≤ price)
      //   cost_price  = cost basis
      price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      sale_price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
      },
      cost_price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
      },
      stock_quantity: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      low_stock_threshold: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      image_url: {
        type: Sequelize.STRING(1024),
        allowNull: true,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
      },
      updated_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'),
      },
      deleted_at: {
        type: Sequelize.DATE(6),
        allowNull: true,
      },
    });

    // Per-product listing (the common access pattern)
    await queryInterface.addIndex('product_variations', ['product_id', 'created_at'], {
      name: 'product_variations_product_created_idx',
    });

    // Workspace-scoped queries (parent ownership defence)
    await queryInterface.addIndex('product_variations', ['workspace_id'], {
      name: 'product_variations_workspace_idx',
    });

    // SKU uniqueness within a workspace. NULLs are distinct in MySQL UNIQUE
    // indexes, so multiple variations can have sku=NULL.
    await queryInterface.addIndex('product_variations', ['workspace_id', 'sku'], {
      name: 'product_variations_workspace_sku_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('product_variations');
    await queryInterface.removeColumn('products', 'variation_type');
    await queryInterface.removeColumn('products', 'has_variations');
  },
};
