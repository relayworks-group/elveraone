import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { JournalEntry, Transaction, Account } = db;

export const journalRepository = {
  async list(workspaceId, { source_type, from, to, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (source_type) where.source_type = source_type;
    if (from) and.push({ entry_date: { [Op.gte]: from } });
    if (to) and.push({ entry_date: { [Op.lte]: to } });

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

    return JournalEntry.findAll({
      where,
      include: [{ model: Transaction, as: 'lines' }],
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId, options = {}) {
    return JournalEntry.findOne({
      where: { id, workspace_id: workspaceId },
      include: [{ model: Transaction, as: 'lines' }],
      ...options,
    });
  },

  async findAccountsByIds(workspaceId, ids, t) {
    return Account.findAll({
      where: { workspace_id: workspaceId, id: { [Op.in]: ids } },
      transaction: t,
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
