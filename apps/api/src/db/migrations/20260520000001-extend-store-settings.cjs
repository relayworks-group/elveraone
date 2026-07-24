'use strict';

/**
 * Extend store_settings with the fields the storefront settings UI actually
 * needs to save — previously they rendered as placeholder cards. JSON
 * columns for blobs that don't need to be queried; decimal/string columns
 * for fields with stable shape.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('store_settings', 'seo_title', {
      type: Sequelize.STRING(160),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('store_settings', 'seo_description', {
      type: Sequelize.STRING(320),
      allowNull: true,
      defaultValue: null,
    });
    await queryInterface.addColumn('store_settings', 'og_image_url', {
      type: Sequelize.STRING(1024),
      allowNull: true,
      defaultValue: null,
    });

    // { google_analytics_id, meta_pixel_id, klaviyo_id, tiktok_pixel_id, ... }
    // Each value: { enabled: bool, account_id?: string }
    await queryInterface.addColumn('store_settings', 'integrations', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    // Array of alias hostnames (the SPA edits these alongside custom_domain).
    await queryInterface.addColumn('store_settings', 'alias_domains', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    // Array of { id, label, countries: [ISO codes], rate: decimal, free_over: decimal? }
    await queryInterface.addColumn('store_settings', 'shipping_zones', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('store_settings', 'free_shipping_threshold', {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('store_settings', 'guest_checkout_enabled', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('store_settings', 'seo_title');
    await queryInterface.removeColumn('store_settings', 'seo_description');
    await queryInterface.removeColumn('store_settings', 'og_image_url');
    await queryInterface.removeColumn('store_settings', 'integrations');
    await queryInterface.removeColumn('store_settings', 'alias_domains');
    await queryInterface.removeColumn('store_settings', 'shipping_zones');
    await queryInterface.removeColumn('store_settings', 'free_shipping_threshold');
    await queryInterface.removeColumn('store_settings', 'guest_checkout_enabled');
  },
};
