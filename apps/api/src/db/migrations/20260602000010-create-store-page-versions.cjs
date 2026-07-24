'use strict';

/**
 * Multi-version page editing.
 *
 * Each store_page now has:
 *   - One or more versions in `store_page_versions`. Each version owns its
 *     own `blocks` payload, a `name`, and a `status` (live | draft |
 *     archived).
 *   - A `live_version_id` FK pointing at the version currently shown to
 *     visitors. Publishing a draft swaps this pointer (and archives the
 *     previously live row).
 *
 * `store_pages.blocks` is kept as a denormalised mirror of the live
 * version's blocks. Public read paths and the existing edit UI continue
 * to read from `store_pages.blocks` unchanged; only the new editor + the
 * publish flow read from the versions table. The publish endpoint is the
 * single place where the mirror is updated, inside a transaction.
 *
 * Backfill creates exactly one 'live' version per existing page from its
 * current blocks, then points `live_version_id` at it.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('store_page_versions', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      page_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'store_pages', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(120), allowNull: false, defaultValue: 'Untitled' },
      status: {
        type: Sequelize.ENUM('live', 'draft', 'archived'),
        allowNull: false,
        defaultValue: 'draft',
      },
      blocks: { type: Sequelize.JSON, allowNull: false },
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

    await queryInterface.addIndex('store_page_versions', ['workspace_id', 'page_id', 'status'], {
      name: 'store_page_versions_ws_page_status_idx',
    });
    await queryInterface.addIndex('store_page_versions', ['page_id', 'created_at'], {
      name: 'store_page_versions_page_created_idx',
    });

    // live_version_id on store_pages — nullable so the migration order works
    // (we create rows, then point at them). Nothing enforces "must be set"
    // at the DB level; the application keeps it in sync.
    await queryInterface.addColumn('store_pages', 'live_version_id', {
      type: Sequelize.CHAR(26),
      allowNull: true,
      defaultValue: null,
      references: { model: 'store_page_versions', key: 'id' },
      onDelete: 'SET NULL',
    });

    // Backfill: one 'Live' version per existing non-deleted page, cloning
    // the page's current blocks.
    await queryInterface.sequelize.query(
      `INSERT INTO store_page_versions (id, workspace_id, page_id, name, status, blocks, created_at, updated_at)
       SELECT
         CONCAT(LEFT(REPLACE(UUID(), '-', ''), 26)) AS id,
         workspace_id,
         id AS page_id,
         'Live' AS name,
         'live' AS status,
         IFNULL(blocks, JSON_ARRAY()) AS blocks,
         NOW(6),
         NOW(6)
       FROM store_pages
       WHERE deleted_at IS NULL`,
    );

    await queryInterface.sequelize.query(
      `UPDATE store_pages sp
       JOIN store_page_versions spv
         ON spv.page_id = sp.id AND spv.status = 'live'
       SET sp.live_version_id = spv.id
       WHERE sp.deleted_at IS NULL`,
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('store_pages', 'live_version_id');
    await queryInterface.dropTable('store_page_versions');
  },
};
