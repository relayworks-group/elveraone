import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { CustomerSegment, CustomerSegmentMember } = db;

export const segmentRepository = {
  async list(workspaceId, { q, kind, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (kind) where.kind = kind;
    if (q) and.push({ name: { [Op.like]: `%${q}%` } });

    if (cursor) {
      const [createdMs, lastId] = decodeCursor(cursor);
      if (createdMs && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(createdMs) } },
            { [Op.and]: [{ created_at: new Date(createdMs) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }

    if (and.length) where[Op.and] = and;

    return CustomerSegment.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return CustomerSegment.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async create(data) {
    return CustomerSegment.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await CustomerSegment.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return CustomerSegment.destroy({ where: { id, workspace_id: workspaceId } });
  },

  // ── Static membership ──
  async listMemberCustomerIds(segmentId, workspaceId) {
    const rows = await CustomerSegmentMember.findAll({
      where: { segment_id: segmentId, workspace_id: workspaceId },
      attributes: ['customer_id'],
    });
    return rows.map((r) => r.customer_id);
  },

  async addMembers(workspaceId, segmentId, customerIds) {
    const records = customerIds.map((customer_id) => ({
      workspace_id: workspaceId,
      segment_id: segmentId,
      customer_id,
    }));
    // Unique index on [segment_id, customer_id] makes this idempotent.
    await CustomerSegmentMember.bulkCreate(records, { ignoreDuplicates: true });
    return records.length;
  },

  async removeMembers(workspaceId, segmentId, customerIds) {
    return CustomerSegmentMember.destroy({
      where: { workspace_id: workspaceId, segment_id: segmentId, customer_id: { [Op.in]: customerIds } },
    });
  },
};

function decodeCursor(cursor) {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const [ms, id] = decoded.split('_');
    if (!ms || !id) return [null, null];
    return [Number(ms), id];
  } catch {
    return [null, null];
  }
}

export function encodeCursor(row) {
  if (!row) return null;
  const ms = new Date(row.created_at).getTime();
  return Buffer.from(`${ms}_${row.id}`, 'utf8').toString('base64url');
}
