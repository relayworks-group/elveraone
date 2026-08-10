'use strict';

/**
 * Saved / reusable sections (EPIC 13.11).
 *
 * A merchant configures a section once, names it, and drops it into other
 * pages. `section` holds one validated section node (the same shape that
 * lives in store_pages.blocks).
 *
 * Clone semantics: inserting a saved section deep-copies it and re-mints
 * node ids, so editing the inserted copy never mutates the original. That
 * is why there is no back-reference from a page to this table.
 *
 * Soft delete, so a name can be freed without breaking an audit trail.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('saved_sections', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      name: { type: Sequelize.STRING(120), allowNull: false },
      // Section type is denormalised so the picker can group and filter
      // without parsing every JSON blob.
      section_type: { type: Sequelize.STRING(40), allowNull: false },
      section: { type: Sequelize.JSON, allowNull: false },
      created_at: { type: Sequelize.DATE(6), allowNull: false },
      updated_at: { type: Sequelize.DATE(6), allowNull: false },
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    await queryInterface.addIndex('saved_sections', ['workspace_id', 'created_at'], {
      name: 'saved_sections_workspace_created_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('saved_sections');
  },
};
