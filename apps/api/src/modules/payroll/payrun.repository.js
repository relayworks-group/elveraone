import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Payrun, PayrunItem } = db;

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

export const payrunRepository = {
  async findById(id, workspaceId) {
    return Payrun.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findItems(payrunId, workspaceId) {
    return PayrunItem.findAll({
      where: { payrun_id: payrunId, workspace_id: workspaceId },
      order: [['created_at', 'ASC']],
    });
  },

  async findHighestNumber(workspaceId, prefix) {
    const row = await Payrun.findOne({
      where: { workspace_id: workspaceId, pay_number: { [Op.like]: `${prefix}%` } },
      order: [['pay_number', 'DESC']],
      paranoid: false,
      attributes: ['pay_number'],
      raw: true,
    });
    return row?.pay_number || null;
  },

  async list(workspaceId, { status, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];
    if (status) where.status = status;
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

    const rows = await Payrun.findAll({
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
