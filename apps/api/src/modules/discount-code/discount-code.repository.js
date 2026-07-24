import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { DiscountCode } = db;

export const discountCodeRepository = {
  async list(workspaceId, { q, isActive, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (typeof isActive === 'boolean') where.is_active = isActive;

    if (q) {
      const upper = q.toUpperCase();
      where[Op.or] = [{ code: { [Op.like]: `%${upper}%` } }, { description: { [Op.like]: `%${q}%` } }];
    }

    if (cursor) {
      const [createdMs, lastId] = decodeCursor(cursor);
      if (createdMs && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(createdMs) } },
            {
              [Op.and]: [{ created_at: new Date(createdMs) }, { id: { [Op.lt]: lastId } }],
            },
          ],
        });
      }
    }

    if (and.length) where[Op.and] = and;

    return DiscountCode.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      // +1 sentinel so the service can detect another page
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return DiscountCode.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByCode(workspaceId, code) {
    return DiscountCode.findOne({ where: { workspace_id: workspaceId, code } });
  },

  async create(data) {
    return DiscountCode.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await DiscountCode.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return DiscountCode.destroy({ where: { id, workspace_id: workspaceId } });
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
