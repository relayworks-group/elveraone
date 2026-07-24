'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('products', {
      id: {
        type: Sequelize.CHAR(26),
        primaryKey: true,
        allowNull: false,
      },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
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
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      cost_price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
      },
      tax_rate: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: true,
      },
      category_id: {
        type: Sequelize.CHAR(26),
        allowNull: true,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      track_inventory: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      stock_quantity: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      image_url: {
        type: Sequelize.STRING(1024),
        allowNull: true,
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

    // Listing index: workspace-scoped + most-recent-first, soft-deleted excluded
    await queryInterface.addIndex('products', ['workspace_id', 'created_at'], {
      name: 'products_workspace_created_idx',
    });

    // Category filter
    await queryInterface.addIndex('products', ['workspace_id', 'category_id'], {
      name: 'products_workspace_category_idx',
    });

    // is_active filter (mostly used together with workspace_id)
    await queryInterface.addIndex('products', ['workspace_id', 'is_active'], {
      name: 'products_workspace_active_idx',
    });

    // SKU uniqueness within a workspace. MySQL UNIQUE indexes treat NULLs as
    // distinct (so multiple rows can have sku=NULL); we only enforce uniqueness
    // when a SKU is actually set.
    await queryInterface.addIndex('products', ['workspace_id', 'sku'], {
      name: 'products_workspace_sku_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('products');
  },
};
