import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Expense } = db;

export const expenseRepository = {
  async list(workspaceId, { q, status, from, to, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (status) where.status = status;
    if (from) and.push({ expense_date: { [Op.gte]: from } });
    if (to) and.push({ expense_date: { [Op.lte]: to } });
    if (q) {
      const like = `%${q}%`;
      and.push({
        [Op.or]: [
          { vendor_name: { [Op.like]: like } },
          { description: { [Op.like]: like } },
          { reference: { [Op.like]: like } },
        ],
      });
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

    return Expense.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return Expense.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async softDelete(id, workspaceId) {
    return Expense.destroy({ where: { id, workspace_id: workspaceId } });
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
