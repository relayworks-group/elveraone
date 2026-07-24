import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { logger } from '../../lib/logger.js';

const { Journal, JournalEntry, Account } = db;

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function encodeCursor(row) {
  return `${new Date(row.created_at ?? row.createdAt).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

function projectJournal(journal, entries = []) {
  const j = journal.toJSON ? journal.toJSON() : journal;
  return {
    id: j.id,
    workspace_id: j.workspace_id,
    date: j.date,
    memo: j.memo,
    source_type: j.source_type,
    source_id: j.source_id,
    posted_by_user_id: j.posted_by_user_id,
    created_at: j.created_at ?? j.createdAt,
    entries: entries.map((e) => {
      const r = e.toJSON ? e.toJSON() : e;
      return {
        id: r.id,
        account_id: r.account_id,
        debit: Number(r.debit),
        credit: Number(r.credit),
        description: r.description,
      };
    }),
    total_debit: round2(entries.reduce((s, e) => s + Number(e.debit || 0), 0)),
    total_credit: round2(entries.reduce((s, e) => s + Number(e.credit || 0), 0)),
  };
}

export const journalService = {
  /**
   * POST /v1/journals — create a manual journal entry.
   *
   * Validation in order:
   *   1. Every account_id belongs to this workspace AND is active.
   *      (The Zod schema enforces shape + per-line mutual exclusivity
   *      + journal-level balance; the service enforces tenancy.)
   *   2. Re-verify balance server-side after coercing decimals — the
   *      schema check is best-effort against rounded floats; the
   *      service's check is authoritative.
   *   3. Insert Journal + JournalEntry rows in ONE transaction so a
   *      mid-way failure can't leave a half-posted journal.
   */
  async createManual(workspaceId, data, ctx = {}) {
    const lines = data.lines || [];

    // ── 1. Tenancy + active check on every account_id ──
    const uniqueAccountIds = Array.from(new Set(lines.map((l) => l.account_id)));
    const accounts = await Account.findAll({
      where: {
        workspace_id: workspaceId,
        id: { [Op.in]: uniqueAccountIds },
      },
      attributes: ['id', 'is_active', 'code', 'name'],
      raw: true,
    });
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const missing = uniqueAccountIds.filter((id) => !byId.has(id));
    if (missing.length) {
      throw new ValidationError(`account_id not found in this workspace: ${missing.join(', ')}`);
    }
    const inactive = accounts.filter((a) => !a.is_active);
    if (inactive.length) {
      const labels = inactive.map((a) => `${a.code} ${a.name}`).join(', ');
      throw new ValidationError(
        `Cannot post to inactive account${inactive.length === 1 ? '' : 's'}: ${labels}`,
      );
    }

    // ── 2. Server-side balance re-check ──
    const totalDebit = round2(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
    const totalCredit = round2(lines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
    if (totalDebit !== totalCredit) {
      throw new ValidationError(
        `Journal does not balance — DR ${totalDebit.toFixed(2)} vs CR ${totalCredit.toFixed(2)}`,
      );
    }
    if (totalDebit === 0) {
      throw new ValidationError('Journal totals are zero — at least one line must have a debit or credit');
    }
    // Every line must have exactly one side > 0 (the Zod schema
    // catches this too, but a hand-crafted request could bypass that
    // path — defence-in-depth).
    for (const l of lines) {
      const d = round2(l.debit);
      const c = round2(l.credit);
      if (d > 0 && c > 0) {
        throw new ValidationError(`Line on account ${l.account_id} has both a debit and a credit`);
      }
      if (d === 0 && c === 0) {
        throw new ValidationError(`Line on account ${l.account_id} has neither a debit nor a credit`);
      }
    }

    // ── 3. Atomic write ──
    const result = await sequelize.transaction(async (t) => {
      const journal = await Journal.create(
        {
          workspace_id: workspaceId,
          date: data.date,
          memo: data.memo || null,
          source_type: 'manual',
          // Manual journals don't reference an external source; null
          // is fine here. The unique index on (workspace_id,
          // source_type, source_id) treats NULL as "not equal", so
          // multiple manual journals can coexist without conflicts.
          source_id: null,
          posted_by_user_id: ctx.userId || null,
        },
        { transaction: t },
      );

      // bulkCreate skips the model's beforeCreate hook — mint ids
      // in the map so MySQL doesn't reject NOT NULL `id`.
      const entries = await JournalEntry.bulkCreate(
        lines.map((l) => ({
          id: generateId(),
          workspace_id: workspaceId,
          journal_id: journal.id,
          account_id: l.account_id,
          debit: round2(l.debit),
          credit: round2(l.credit),
          description: l.description || null,
        })),
        { transaction: t },
      );

      return { journal, entries };
    });

    logger.info(
      {
        workspaceId,
        journalId: result.journal.id,
        lineCount: result.entries.length,
        total: totalDebit,
        userId: ctx.userId || null,
      },
      'manual journal posted',
    );

    return projectJournal(result.journal, result.entries);
  },

  async getById(workspaceId, id) {
    const journal = await Journal.findOne({
      where: { id, workspace_id: workspaceId },
    });
    if (!journal) throw new NotFoundError('Journal');
    const entries = await JournalEntry.findAll({
      where: { journal_id: id, workspace_id: workspaceId },
      order: [['created_at', 'ASC']],
    });
    return projectJournal(journal, entries);
  },

  async list(workspaceId, query) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (query.source_type) where.source_type = query.source_type;
    if (query.from) and.push({ date: { [Op.gte]: query.from } });
    if (query.to) and.push({ date: { [Op.lte]: query.to } });

    if (query.cursor) {
      const [ms, lastId] = decodeCursor(query.cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(ms) } },
            {
              [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }],
            },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const limit = query.limit || 50;
    const journals = await Journal.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = journals.length > limit;
    const sliced = hasMore ? journals.slice(0, limit) : journals;

    // Pull all entries for the page in one query, then group by
    // journal_id — avoids the N+1 of fetching per journal.
    const ids = sliced.map((j) => j.id);
    const entries =
      ids.length > 0
        ? await JournalEntry.findAll({
            where: { journal_id: { [Op.in]: ids } },
            order: [['created_at', 'ASC']],
          })
        : [];
    const byJournalId = new Map();
    for (const e of entries) {
      const arr = byJournalId.get(e.journal_id) || [];
      arr.push(e);
      byJournalId.set(e.journal_id, arr);
    }

    return {
      data: sliced.map((j) => projectJournal(j, byJournalId.get(j.id) || [])),
      next_cursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
    };
  },
};
