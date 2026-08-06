import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { BankAccount, Account, ImportedTransaction } = db;

// Ordered (created_at DESC, id DESC); the cursor is that tuple. created_at is a
// DATE so we page on epoch millis to avoid timezone/format ambiguity.
export function encodeCursor(row) {
  if (!row) return null;
  return `${new Date(row.created_at ?? row.createdAt).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const idx = cursor.lastIndexOf('_');
  if (idx < 0) return [null, null];
  const ms = Number(cursor.slice(0, idx));
  const id = cursor.slice(idx + 1);
  if (!Number.isFinite(ms) || !id) return [null, null];
  return [ms, id];
}

const withChartAccount = [
  { model: Account, as: 'chartAccount', attributes: ['id', 'code', 'name', 'type', 'is_active'] },
];

export const bankAccountRepository = {
  async findById(id, workspaceId, opts = {}) {
    return BankAccount.findOne({
      where: { id, workspace_id: workspaceId },
      include: withChartAccount,
      ...opts,
    });
  },

  // Includes soft-deleted rows. Used by connect-finalise, which must restore a
  // previously disconnected feed rather than trip the unique index.
  async findByProviderAccount(workspaceId, provider, providerAccountId, opts = {}) {
    return BankAccount.findOne({
      where: {
        workspace_id: workspaceId,
        provider,
        provider_account_id: providerAccountId,
      },
      paranoid: false,
      ...opts,
    });
  },

  async create(data, opts = {}) {
    return BankAccount.create(data, opts);
  },

  async update(id, workspaceId, data, opts = {}) {
    const [count] = await BankAccount.update(data, {
      where: { id, workspace_id: workspaceId },
      ...opts,
    });
    return count > 0;
  },

  async softDelete(id, workspaceId, opts = {}) {
    return BankAccount.destroy({ where: { id, workspace_id: workspaceId }, ...opts });
  },

  async countTransactions(id, workspaceId, where = {}) {
    return ImportedTransaction.count({
      where: { workspace_id: workspaceId, bank_account_id: id, ...where },
    });
  },

  async list(workspaceId, { q, provider, is_active: isActive, cursor, limit = 50 } = {}) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (provider === 'manual') where.provider = null;
    else if (provider) where.provider = provider;
    if (typeof isActive === 'boolean') where.is_active = isActive;
    if (q) {
      and.push({
        [Op.or]: [{ name: { [Op.like]: `%${q}%` } }, { institution: { [Op.like]: `%${q}%` } }],
      });
    }
    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        const at = new Date(ms);
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: at } },
            { [Op.and]: [{ created_at: at }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await BankAccount.findAll({
      where,
      include: withChartAccount,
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
