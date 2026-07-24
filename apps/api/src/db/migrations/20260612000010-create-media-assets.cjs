'use strict';

/**
 * Media library — workspace images for the storefront. Rows are recorded
 * after a successful presigned-S3 upload; the storefront Library tab and
 * the editor's image picker read from here.
 *
 * Soft delete only — the S3 object is left in place (cheap, and it may
 * still be referenced by a published page).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('media_assets', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(160), allowNull: false },
      url: { type: Sequelize.STRING(1024), allowNull: false },
      key: { type: Sequelize.STRING(512), allowNull: false },
      content_type: { type: Sequelize.STRING(128), allowNull: true },
      size: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      width: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      height: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('media_assets', ['workspace_id', 'created_at'], {
      name: 'media_assets_workspace_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('media_assets');
  },
};
