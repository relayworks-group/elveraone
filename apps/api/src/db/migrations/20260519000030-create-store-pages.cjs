'use strict';

/**
 * Storefront pages — one row per (workspace, page_type, slug).
 *
 * `slug` carries the override target for non-singleton page types:
 *   - home / cart / checkout              → slug = '' (one row each)
 *   - product (baseline)                  → slug = ''
 *   - category (baseline)                 → slug = ''
 *   - category (per-category override)    → slug = '<category-slug>'
 *   - custom pages (About, Contact, ...)  → slug = '<user-chosen>'
 *
 * Block schemas live in `packages/shared` so the AI assistant can validate
 * its output against the same shape the API persists.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('store_pages', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      page_type: {
        type: Sequelize.ENUM('home', 'category', 'product', 'cart', 'checkout', 'custom'),
        allowNull: false,
      },
      // Empty string for singletons; non-empty for category overrides and
      // custom pages. Stored as VARCHAR (not nullable) so the composite
      // unique index works under MySQL — NULL columns don't collide.
      slug: { type: Sequelize.STRING(160), allowNull: false, defaultValue: '' },
      title: { type: Sequelize.STRING(255), allowNull: false, defaultValue: '' },
      blocks: { type: Sequelize.JSON, allowNull: false },
      is_published: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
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
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    await queryInterface.addIndex('store_pages', ['workspace_id', 'page_type', 'slug'], {
      name: 'store_pages_workspace_type_slug_unique',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('store_pages');
  },
};
