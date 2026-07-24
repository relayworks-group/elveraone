'use strict';

/**
 * Index `store_settings.custom_domain` for the public storefront tenant
 * resolver: every public request hits Redis first, but a cold-cache lookup
 * must still find the workspace from the request's Host header in O(log n).
 *
 * Not a unique index — two workspaces theoretically could share a domain
 * during migration windows. The resolver picks the most-recent match and
 * the admin UI prevents new collisions.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.addIndex('store_settings', ['custom_domain'], {
      name: 'store_settings_custom_domain_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('store_settings', 'store_settings_custom_domain_idx');
  },
};
