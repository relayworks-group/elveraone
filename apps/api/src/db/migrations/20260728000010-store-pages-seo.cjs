'use strict';

/**
 * Per-page SEO overrides (EPIC 13.10).
 *
 * store_settings already carries store-wide seo_title / seo_description /
 * og_image_url. These columns let a single page override them; an empty
 * value falls back to the store default at render time.
 *
 * Deliberately on store_pages and NOT on store_page_versions: SEO is
 * metadata about the page's identity, not part of the design a working
 * version stages, so publishing a draft must not swap the page's meta out
 * from under it.
 *
 * Column widths match the store_settings equivalents so a value can be
 * copied between them without truncation.
 *
 * Guarded with describeTable so re-running against an already-patched
 * database is a no-op (same pattern as 20260611000030).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('store_pages');

    if (!table.seo_title) {
      await queryInterface.addColumn('store_pages', 'seo_title', {
        type: Sequelize.STRING(160),
        allowNull: true,
      });
    }
    if (!table.seo_description) {
      await queryInterface.addColumn('store_pages', 'seo_description', {
        type: Sequelize.STRING(320),
        allowNull: true,
      });
    }
    if (!table.og_image_url) {
      await queryInterface.addColumn('store_pages', 'og_image_url', {
        type: Sequelize.STRING(1024),
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('store_pages');
    if (table.og_image_url) await queryInterface.removeColumn('store_pages', 'og_image_url');
    if (table.seo_description) await queryInterface.removeColumn('store_pages', 'seo_description');
    if (table.seo_title) await queryInterface.removeColumn('store_pages', 'seo_title');
  },
};
