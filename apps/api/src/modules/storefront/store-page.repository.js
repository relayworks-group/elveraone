import { db } from '../../db/models/index.js';

const { StorePage } = db;

export const storePageRepository = {
  async list(workspaceId, { page_type } = {}) {
    const where = { workspace_id: workspaceId };
    if (page_type) where.page_type = page_type;
    return StorePage.findAll({
      where,
      order: [
        ['page_type', 'ASC'],
        ['slug', 'ASC'],
      ],
    });
  },

  async findById(id, workspaceId) {
    return StorePage.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByTypeSlug(workspaceId, page_type, slug = '') {
    return StorePage.findOne({ where: { workspace_id: workspaceId, page_type, slug } });
  },

  async create(data) {
    return StorePage.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await StorePage.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return StorePage.destroy({ where: { id, workspace_id: workspaceId } });
  },
};
