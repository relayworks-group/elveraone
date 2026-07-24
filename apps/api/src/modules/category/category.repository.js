import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Category } = db;

export const categoryRepository = {
  async list(workspaceId, { q } = {}) {
    const where = { workspace_id: workspaceId };
    if (q) where.name = { [Op.like]: `%${q}%` };
    return Category.findAll({ where, order: [['name', 'ASC']] });
  },

  async findById(id, workspaceId) {
    return Category.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findBySlug(workspaceId, slug) {
    return Category.findOne({ where: { workspace_id: workspaceId, slug } });
  },

  async create(data) {
    return Category.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Category.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return Category.destroy({ where: { id, workspace_id: workspaceId } });
  },
};
