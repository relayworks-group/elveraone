import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';
import { NotFoundError } from '../../lib/errors.js';

const { MediaAsset } = db;

// Hard per-workspace cap — a runaway client can't fill the table. Far
// above what a small-business storefront realistically needs.
const MAX_ASSETS = 2000;

export const mediaService = {
  async list(workspaceId, { q } = {}) {
    const where = { workspace_id: workspaceId };
    if (q) where.name = { [Op.like]: `%${q}%` };
    return MediaAsset.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: MAX_ASSETS,
    });
  },

  async create(workspaceId, data) {
    const count = await MediaAsset.count({ where: { workspace_id: workspaceId } });
    if (count >= MAX_ASSETS) {
      throw Object.assign(new Error('Media library is full — delete unused images first'), {
        statusCode: 422,
        code: 'library_full',
      });
    }
    return MediaAsset.create({ workspace_id: workspaceId, ...data });
  },

  async update(workspaceId, id, { name }) {
    const row = await MediaAsset.findOne({ where: { id, workspace_id: workspaceId } });
    if (!row) throw new NotFoundError('Media asset');
    await row.update({ name });
    return row;
  },

  // Soft delete only — the S3 object stays (it may still be referenced by
  // a published page); a future cleanup job can garbage-collect orphans.
  async remove(workspaceId, id) {
    const row = await MediaAsset.findOne({ where: { id, workspace_id: workspaceId } });
    if (!row) throw new NotFoundError('Media asset');
    await row.destroy();
    return { id, deleted: true };
  },
};
