import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Customer } = db;

export const customerRepository = {
  async list(workspaceId, { q, tag, unsubscribed, ids, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (typeof unsubscribed === 'boolean') {
      where.unsubscribed_at = unsubscribed ? { [Op.ne]: null } : { [Op.is]: null };
    }

    // Restrict to an explicit id set (used when filtering by segment_id —
    // the service resolves segment membership to ids first).
    if (Array.isArray(ids)) {
      where.id = ids.length ? { [Op.in]: ids } : { [Op.in]: ['__none__'] };
    }

    if (q) {
      const like = `%${q}%`;
      and.push({
        [Op.or]: [
          { name: { [Op.like]: like } },
          { email: { [Op.like]: like } },
          { company: { [Op.like]: like } },
          { phone: { [Op.like]: like } },
        ],
      });
    }

    // Pragmatic tag filter — tags are a JSON array; MySQL casts the column
    // for LIKE so `%"vip"%` matches an element without a JSON function.
    if (tag) {
      and.push({ tags: { [Op.like]: `%"${tag}"%` } });
    }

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

    return Customer.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return Customer.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByEmail(workspaceId, email) {
    if (!email) return null;
    return Customer.findOne({ where: { workspace_id: workspaceId, email } });
  },

  async create(data) {
    return Customer.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Customer.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return Customer.destroy({ where: { id, workspace_id: workspaceId } });
  },

  // Full non-deleted customer rows for a workspace — used by campaign
  // audience resolution (no segment) and dynamic-segment evaluation.
  async listAll(workspaceId) {
    return Customer.findAll({ where: { workspace_id: workspaceId }, order: [['created_at', 'DESC']] });
  },

  async listByIds(workspaceId, ids) {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    return Customer.findAll({ where: { workspace_id: workspaceId, id: { [Op.in]: ids } } });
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
