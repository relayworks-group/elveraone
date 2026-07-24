import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { CustomerSegment, CustomerSegmentMember, Customer } = db;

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

export const customerSegmentRepository = {
  async findById(id, workspaceId) {
    return CustomerSegment.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByName(workspaceId, name) {
    return CustomerSegment.findOne({
      where: { workspace_id: workspaceId, name: String(name).trim() },
    });
  },

  async create(data) {
    return CustomerSegment.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await CustomerSegment.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async remove(id, workspaceId) {
    return CustomerSegment.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async list(workspaceId, { q, type, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (type) where.type = type;
    if (q) {
      where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { description: { [Op.like]: `%${q}%` } }];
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

    const rows = await CustomerSegment.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: sliced,
      nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
    };
  },

  // ── Static membership ────────────────────────────────────────────
  async addMembers(segmentId, workspaceId, customerIds) {
    const rows = customerIds.map((cid) => ({
      segment_id: segmentId,
      customer_id: cid,
      workspace_id: workspaceId,
      added_at: new Date(),
    }));
    // ignoreDuplicates ensures re-adds are no-ops (composite PK).
    return CustomerSegmentMember.bulkCreate(rows, { ignoreDuplicates: true });
  },

  async removeMembers(segmentId, workspaceId, customerIds) {
    return CustomerSegmentMember.destroy({
      where: {
        segment_id: segmentId,
        workspace_id: workspaceId,
        customer_id: { [Op.in]: customerIds },
      },
    });
  },

  async listMembers(segmentId, workspaceId, { cursor, limit = 50 }) {
    // Cursor on (added_at, customer_id) for stable pagination.
    const where = { segment_id: segmentId, workspace_id: workspaceId };
    const and = [];
    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { added_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ added_at: new Date(ms) }, { customer_id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await CustomerSegmentMember.findAll({
      where,
      include: [{ model: Customer, attributes: undefined }],
      order: [
        ['added_at', 'DESC'],
        ['customer_id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: sliced,
      nextCursor: hasMore
        ? `${new Date(sliced[sliced.length - 1].added_at).getTime()}_${sliced[sliced.length - 1].customer_id}`
        : null,
    };
  },

  async countMembers(segmentId, workspaceId) {
    return CustomerSegmentMember.count({
      where: { segment_id: segmentId, workspace_id: workspaceId },
    });
  },
};
