import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { SavedSection } = db;

/**
 * Every query is workspace-scoped in the WHERE clause, not by filtering
 * afterwards — a saved section from another workspace must be
 * indistinguishable from one that doesn't exist.
 */
export const savedSectionRepository = {
  list(workspaceId, { q, section_type: sectionType } = {}, limit) {
    const where = { workspace_id: workspaceId };
    if (q) where.name = { [Op.like]: `%${q}%` };
    if (sectionType) where.section_type = sectionType;
    return SavedSection.findAll({ where, order: [['created_at', 'DESC']], limit });
  },

  findById(id, workspaceId) {
    return SavedSection.findOne({ where: { id, workspace_id: workspaceId } });
  },

  count(workspaceId) {
    return SavedSection.count({ where: { workspace_id: workspaceId } });
  },

  create(data) {
    return SavedSection.create(data);
  },
};
