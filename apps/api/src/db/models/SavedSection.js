import { DataTypes } from 'sequelize';
import { sequelize } from '../connection.js';
import { generateId } from '../../lib/ids.js';

/**
 * A named, reusable section a merchant can drop into any page (EPIC 13.11).
 * `section` holds one validated section node — the same shape stored in
 * store_pages.blocks. Inserting clones it, so the saved original is never
 * mutated by edits made to a copy on a page.
 */
const SavedSection = sequelize.define(
  'SavedSection',
  {
    id: { type: DataTypes.CHAR(26), primaryKey: true },
    workspace_id: { type: DataTypes.CHAR(26), allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    section_type: { type: DataTypes.STRING(40), allowNull: false },
    section: { type: DataTypes.JSON, allowNull: false },
  },
  {
    tableName: 'saved_sections',
    underscored: true,
    timestamps: true,
    paranoid: true,
    hooks: {
      beforeCreate(row) {
        if (!row.id) row.id = generateId();
      },
    },
  },
);

export { SavedSection };
