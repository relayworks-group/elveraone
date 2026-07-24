import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { CustomerInteraction } = db;

export const interactionRepository = {
  async listByCustomer(workspaceId, customerId, { type, cursor, limit }) {
    const where = { workspace_id: workspaceId, customer_id: customerId };
    const and = [];

    if (type) where.type = type;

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

    return CustomerInteraction.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async create(data) {
    return CustomerInteraction.create(data);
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
