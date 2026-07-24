import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { CustomerInteraction } = db;

export function encodeCursor(row) {
  return `${new Date(row.occurred_at).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

export const customerInteractionRepository = {
  async create(data) {
    return CustomerInteraction.create(data);
  },

  async list(workspaceId, customerId, { type, direction, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId, customer_id: customerId };
    const and = [];

    if (type) where.type = type;
    if (direction) where.direction = direction;
    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        // Page backwards through (occurred_at DESC, id DESC) — the
        // `(customer_id, occurred_at)` index serves this directly.
        and.push({
          [Op.or]: [
            { occurred_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ occurred_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await CustomerInteraction.findAll({
      where,
      order: [
        ['occurred_at', 'DESC'],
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
};
