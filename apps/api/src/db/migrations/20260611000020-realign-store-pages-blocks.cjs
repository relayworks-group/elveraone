'use strict';

/**
 * Realign store_pages / store_page_versions / store_settings with the
 * committed schema.
 *
 * A storefront redesign was once run from an UNCOMMITTED working tree
 * (migration `20260604000010-storefront-redesign` — the file was never
 * committed and no longer exists). On databases where it ran, it renamed
 * `blocks` → `sections` (section-document shape the current code can't
 * read) and added `theme` / `announcement` / `storefront_header` /
 * `storefront_footer` to store_settings. The API now 500s on every
 * store-page query ("Unknown column 'blocks'").
 *
 * This migration restores the committed shape, defensively:
 *   - Databases that never ran the stray migration are untouched (no-op).
 *   - Where `sections` exists, `blocks` is recreated EMPTY — the section
 *     documents use a different block vocabulary and cannot be converted;
 *     affected pages reset to "no blocks" and are re-editable immediately.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const pages = await queryInterface.describeTable('store_pages');
    if (!pages.blocks) {
      await queryInterface.addColumn('store_pages', 'blocks', {
        type: Sequelize.JSON,
        allowNull: true,
      });
      await queryInterface.sequelize.query(
        `UPDATE store_pages SET blocks = JSON_ARRAY() WHERE blocks IS NULL`,
      );
      await queryInterface.changeColumn('store_pages', 'blocks', {
        type: Sequelize.JSON,
        allowNull: false,
      });
    }
    if (pages.sections) {
      await queryInterface.removeColumn('store_pages', 'sections');
    }

    const versions = await queryInterface.describeTable('store_page_versions');
    if (!versions.blocks) {
      await queryInterface.addColumn('store_page_versions', 'blocks', {
        type: Sequelize.JSON,
        allowNull: true,
      });
      await queryInterface.sequelize.query(
        `UPDATE store_page_versions SET blocks = JSON_ARRAY() WHERE blocks IS NULL`,
      );
      await queryInterface.changeColumn('store_page_versions', 'blocks', {
        type: Sequelize.JSON,
        allowNull: false,
      });
    }
    if (versions.sections) {
      await queryInterface.removeColumn('store_page_versions', 'sections');
    }

    const settings = await queryInterface.describeTable('store_settings');
    for (const col of ['theme', 'announcement', 'storefront_header', 'storefront_footer']) {
      if (settings[col]) {
        await queryInterface.removeColumn('store_settings', col);
      }
    }
  },

  async down() {
    // Nothing to restore — the columns this removes only ever existed on
    // databases polluted by the uncommitted migration.
  },
};
