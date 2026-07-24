import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Payrun, PayrunItem, StaffMember } = db;

const itemInclude = {
  model: PayrunItem,
  as: 'items',
  include: [{ model: StaffMember, as: 'staffMember', attributes: ['id', 'first_name', 'last_name'] }],
};

export const payrunRepository = {
  async list(workspaceId, { status, from, to, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (status) where.status = status;
    if (from) and.push({ payment_date: { [Op.gte]: from } });
    if (to) and.push({ payment_date: { [Op.lte]: to } });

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

    return Payrun.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId, t) {
    return Payrun.findOne({
      where: { id, workspace_id: workspaceId },
      include: [itemInclude],
      order: [[{ model: PayrunItem, as: 'items' }, 'created_at', 'ASC']],
      transaction: t,
    });
  },

  async softDelete(id, workspaceId) {
    return Payrun.destroy({ where: { id, workspace_id: workspaceId } });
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
