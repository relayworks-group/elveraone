import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { StaffMember } = db;

export function encodeCursor(row) {
  return `${new Date(row.created_at).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

export const staffRepository = {
  async findById(id, workspaceId) {
    return StaffMember.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async create(data) {
    return StaffMember.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await StaffMember.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  async remove(id, workspaceId) {
    return StaffMember.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async listActive(workspaceId) {
    return StaffMember.findAll({ where: { workspace_id: workspaceId, status: 'active' } });
  },

  async list(workspaceId, { q, status, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];
    if (status) where.status = status;
    if (q) {
      where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { email: { [Op.like]: `%${q}%` } }];
    }
    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await StaffMember.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return { rows: sliced, nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null };
  },
};
