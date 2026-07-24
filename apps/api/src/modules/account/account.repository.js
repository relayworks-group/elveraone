import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Account, Transaction } = db;

export const accountRepository = {
  async list(workspaceId, { q, type, is_active, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (type) where.type = type;
    if (typeof is_active === 'boolean') where.is_active = is_active;

    if (q) {
      const like = `%${q}%`;
      and.push({ [Op.or]: [{ name: { [Op.like]: like } }, { code: { [Op.like]: like } }] });
    }

    if (cursor) {
      // Accounts are ordered by code; cursor is the last code seen.
      and.push({ code: { [Op.gt]: cursor } });
    }

    if (and.length) where[Op.and] = and;

    return Account.findAll({
      where,
      order: [['code', 'ASC']],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return Account.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByCode(workspaceId, code, options = {}) {
    return Account.findOne({ where: { workspace_id: workspaceId, code }, ...options });
  },

  async create(data, options = {}) {
    return Account.create(data, options);
  },

  async update(id, workspaceId, data) {
    const [count] = await Account.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  async destroy(id, workspaceId) {
    return Account.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async countTransactions(accountId, workspaceId) {
    return Transaction.count({ where: { account_id: accountId, workspace_id: workspaceId } });
  },
};
