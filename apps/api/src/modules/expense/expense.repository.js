import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Expense } = db;

export function encodeCursor(row) {
  return `${row.date}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const idx = cursor.lastIndexOf('_');
  if (idx < 0) return [null, null];
  const date = cursor.slice(0, idx);
  const id = cursor.slice(idx + 1);
  return [date || null, id || null];
}

export const expenseRepository = {
  async findById(id, workspaceId) {
    return Expense.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async create(data, opts = {}) {
    return Expense.create(data, opts);
  },

  async list(workspaceId, { q, category, from, to, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (category) where.category = category;
    if (q) where.payee = { [Op.like]: `%${q}%` };
    if (from) and.push({ date: { [Op.gte]: from } });
    if (to) and.push({ date: { [Op.lte]: to } });
    if (cursor) {
      // Order is (date DESC, id DESC); page past the cursor tuple.
      const [d, lastId] = decodeCursor(cursor);
      if (d && lastId) {
        and.push({
          [Op.or]: [{ date: { [Op.lt]: d } }, { [Op.and]: [{ date: d }, { id: { [Op.lt]: lastId } }] }],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await Expense.findAll({
      where,
      order: [
        ['date', 'DESC'],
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
