'use strict';

/**
 * Per-version storefront chrome — lets a working version carry its own
 * theme + announcement + header + footer, so applying a theme stages the
 * whole look on a draft WITHOUT touching the live store. Publishing the
 * version applies its chrome to store_settings.
 *
 * NULL = the version inherits the live store_settings chrome (the default
 * for every existing version and any draft that isn't a theme redesign).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const cols = await queryInterface.describeTable('store_page_versions');
    if (!cols.chrome) {
      await queryInterface.addColumn('store_page_versions', 'chrome', {
        type: Sequelize.JSON,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('store_page_versions', 'chrome');
  },
};
