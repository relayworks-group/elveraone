import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Account, JournalEntry } = db;

export const accountRepository = {
  async findById(id, workspaceId) {
    return Account.findOne({ where: { id, workspace_id: workspaceId } });
  },

  // Code uniqueness check — includes paranoid-deleted rows so a
  // resurrected workspace can't shadow an old code that's still
  // soft-deleted. The unique constraint in the DB enforces this too;
  // we pre-check for a clean 409 error path.
  async findByCode(workspaceId, code) {
    return Account.findOne({
      where: { workspace_id: workspaceId, code: String(code).trim() },
      paranoid: false,
    });
  },

  async create(data) {
    return Account.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Account.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  // Paranoid delete — sets `deleted_at`, keeps the row so journal
  // entries that reference it can still resolve the account name.
  async softDelete(id, workspaceId) {
    return Account.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async list(workspaceId, { type, include_inactive, q }) {
    const where = { workspace_id: workspaceId };
    if (type) where.type = type;
    if (!include_inactive) where.is_active = true;
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { code: { [Op.like]: `%${q}%` } },
        { description: { [Op.like]: `%${q}%` } },
      ];
    }
    return Account.findAll({
      where,
      order: [
        ['code', 'ASC'],
        ['name', 'ASC'],
      ],
    });
  },

  // How many journal entries reference this account? The delete guard
  // refuses if > 0. Workspace-scoped because IDs are global but
  // tenancy isn't, so the FK could theoretically be touched from
  // another workspace via a malformed payload — defence-in-depth.
  async countEntries(accountId, workspaceId) {
    return JournalEntry.count({
      where: { account_id: accountId, workspace_id: workspaceId },
    });
  },
};
