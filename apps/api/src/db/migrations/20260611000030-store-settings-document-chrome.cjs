'use strict';

/**
 * Storefront document chrome on store_settings — the committed version of
 * what the lost uncommitted redesign attempted:
 *
 *   theme              JSON — fonts, colour schemes s1–s4, button style,
 *                      radius / spacing / shadow / container tokens
 *   announcement       JSON — rotating announcement bar
 *   storefront_header  JSON — menu links, sticky, search/cart toggles
 *   storefront_footer  JSON — link columns + layout
 *
 * All nullable; NULL = theme defaults apply (see DEFAULT_THEME in
 * packages/shared). describeTable guards make this idempotent on any
 * database the stray migration once touched.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const settings = await queryInterface.describeTable('store_settings');
    for (const col of ['theme', 'announcement', 'storefront_header', 'storefront_footer']) {
      if (!settings[col]) {
        await queryInterface.addColumn('store_settings', col, {
          type: Sequelize.JSON,
          allowNull: true,
        });
      }
    }
  },

  async down(queryInterface) {
    for (const col of ['storefront_footer', 'storefront_header', 'announcement', 'theme']) {
      await queryInterface.removeColumn('store_settings', col);
    }
  },
};
