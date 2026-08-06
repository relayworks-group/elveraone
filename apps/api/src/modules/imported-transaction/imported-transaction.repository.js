import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { ImportedTransaction, BankAccount, Account, ReconciliationRule } = db;

// Ordered (date DESC, id DESC), backed by imported_transactions_page_idx.
export function encodeCursor(row) {
  if (!row) return null;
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

const listIncludes = [
  { model: BankAccount, as: 'bankAccount', attributes: ['id', 'name', 'institution', 'currency'] },
  { model: Account, as: 'suggestedAccount', attributes: ['id', 'code', 'name', 'type'] },
  { model: ReconciliationRule, as: 'suggestedRule', attributes: ['id', 'name'] },
];

export const importedTransactionRepository = {
  async findById(id, workspaceId, opts = {}) {
    return ImportedTransaction.findOne({
      where: { id, workspace_id: workspaceId },
      include: listIncludes,
      ...opts,
    });
  },

  async list(workspaceId, { bank_account_id: bankAccountId, status, from, to, q, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (bankAccountId) where.bank_account_id = bankAccountId;
    if (status) where.status = status;
    if (from) and.push({ date: { [Op.gte]: from } });
    if (to) and.push({ date: { [Op.lte]: to } });
    if (q) {
      and.push({
        [Op.or]: [{ description: { [Op.like]: `%${q}%` } }, { merchant_name: { [Op.like]: `%${q}%` } }],
      });
    }
    if (cursor) {
      const [d, lastId] = decodeCursor(cursor);
      if (d && lastId) {
        and.push({
          [Op.or]: [{ date: { [Op.lt]: d } }, { [Op.and]: [{ date: d }, { id: { [Op.lt]: lastId } }] }],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await ImportedTransaction.findAll({
      where,
      include: listIncludes,
      order: [
        ['date', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return { rows: sliced, nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null };
  },

  async setStatus(ids, workspaceId, fromStatus, toStatus) {
    const [count] = await ImportedTransaction.update(
      { status: toStatus },
      {
        where: {
          workspace_id: workspaceId,
          id: { [Op.in]: Array.isArray(ids) ? ids : [ids] },
          status: fromStatus,
        },
      },
    );
    return count;
  },

  async countByStatus(workspaceId, status) {
    return ImportedTransaction.count({ where: { workspace_id: workspaceId, status } });
  },
};
