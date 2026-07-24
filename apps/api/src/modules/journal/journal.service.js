import { ValidationError, NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { journalRepository, encodeCursor } from './journal.repository.js';
import { postingService, getBusinessContext } from './posting.service.js';

const { sequelize } = db;

export const journalService = {
  async list(workspaceId, query) {
    const { source_type, from, to, cursor, limit } = query;
    const rows = await journalRepository.list(workspaceId, { source_type, from, to, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await journalRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Journal entry');
    return row;
  },

  /** Manual journal entry (story 5.5). Validated for balance in the schema; here
   * we verify every account belongs to the workspace, then post it. */
  async createManual(workspaceId, userId, data) {
    return sequelize.transaction(async (t) => {
      const ids = [...new Set(data.lines.map((l) => l.account_id))];
      const accounts = await journalRepository.findAccountsByIds(workspaceId, ids, t);
      if (accounts.length !== ids.length) {
        throw new ValidationError('One or more accounts do not belong to this workspace');
      }
      const ctx = await getBusinessContext(workspaceId, t);
      const entry = await postingService.postJournal(
        workspaceId,
        {
          source_type: 'manual',
          source_id: null,
          entry_date: data.entry_date,
          memo: data.memo,
          basis: ctx.basis,
          created_by: userId,
          lines: data.lines,
        },
        t,
      );
      // Read within the transaction so the lines are present without a
      // read-after-commit race.
      return journalRepository.findById(entry.id, workspaceId, { transaction: t });
    });
  },
};
