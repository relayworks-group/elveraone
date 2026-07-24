import { UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { accountRepository } from './account.repository.js';
import { DEFAULT_ACCOUNTS } from './default-accounts.js';

const { sequelize } = db;

export const accountService = {
  async list(workspaceId, query) {
    const { q, type, is_active, cursor, limit } = query;
    const rows = await accountRepository.list(workspaceId, { q, type, is_active, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? data[data.length - 1].code : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await accountRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Account');
    return row;
  },

  async create(workspaceId, data) {
    try {
      return await accountRepository.create({ ...data, workspace_id: workspaceId });
    } catch (err) {
      if (err instanceof UniqueConstraintError) {
        throw new ConflictError(`An account with code "${data.code}" already exists`);
      }
      throw err;
    }
  },

  async update(workspaceId, id, data) {
    const existing = await accountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Account');
    try {
      await accountRepository.update(id, workspaceId, data);
    } catch (err) {
      if (err instanceof UniqueConstraintError) {
        throw new ConflictError(`An account with code "${data.code}" already exists`);
      }
      throw err;
    }
    return accountRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const existing = await accountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Account');
    // Hard delete only allowed when nothing references the account (story 5.4).
    const refs = await accountRepository.countTransactions(id, workspaceId);
    if (refs > 0) {
      throw new ConflictError('Cannot delete an account that has posted transactions');
    }
    await accountRepository.destroy(id, workspaceId);
    return { id, deleted: true };
  },

  /**
   * Idempotently seed the default AU SMB chart of accounts. Re-running only
   * inserts codes that are missing — existing accounts are never duplicated or
   * overwritten (story 2.13).
   */
  async seedDefaults(workspaceId) {
    return sequelize.transaction(async (t) => {
      const created = [];
      for (const def of DEFAULT_ACCOUNTS) {
        const existing = await accountRepository.findByCode(workspaceId, def.code, {
          transaction: t,
        });
        if (existing) continue;
        const row = await accountRepository.create(
          { ...def, workspace_id: workspaceId, is_active: true },
          { transaction: t },
        );
        created.push(row);
      }
      return { created_count: created.length, accounts: created };
    });
  },
};
