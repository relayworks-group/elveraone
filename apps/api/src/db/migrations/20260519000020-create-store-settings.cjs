'use strict';

/**
 * Storefront settings — 1:1 with workspace. Identity and theme are flat
 * columns; payment toggles and navigation are JSON blobs (free-form within
 * a known shape and never used as a join key).
 *
 * Page-builder blocks (page_blocks, custom_pages, footer block array) are
 * intentionally deferred to a separate storefront-editor module.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('store_settings', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        unique: true,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },

      // ─── Identity ───
      store_name: { type: Sequelize.STRING(255), allowNull: false, defaultValue: '' },
      store_tagline: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      store_logo: { type: Sequelize.STRING(1024), allowNull: true, defaultValue: null },
      store_logo_size: { type: Sequelize.STRING(16), allowNull: false, defaultValue: '48px' },
      custom_domain: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      store_address: { type: Sequelize.STRING(512), allowNull: true, defaultValue: null },
      store_phone: { type: Sequelize.STRING(64), allowNull: true, defaultValue: null },
      store_email: { type: Sequelize.STRING(255), allowNull: true, defaultValue: null },
      abn_acn: { type: Sequelize.STRING(32), allowNull: true, defaultValue: null },
      gst_registered: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },

      // ─── Theme ───
      global_font: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'Roboto' },
      global_heading_color: { type: Sequelize.STRING(16), allowNull: false, defaultValue: '#000000' },
      global_body_color: { type: Sequelize.STRING(16), allowNull: false, defaultValue: '#000000' },

      // ─── Payments / Navigation / Footer ───
      // stripe_key is stored here for now; will move to encrypted column when
      // we wire up Stripe Connect (see rebuild plan: encryption at rest).
      payment_methods: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      navigation_links: { type: Sequelize.JSON, allowNull: true, defaultValue: null },
      footer_text: { type: Sequelize.STRING(512), allowNull: true, defaultValue: null },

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
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('store_settings');
  },
};
