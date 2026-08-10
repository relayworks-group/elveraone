import { UniqueConstraintError, fn, col } from 'sequelize';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { db } from '../../db/models/index.js';
import { accountRepository } from './account.repository.js';

const { JournalEntry } = db;

// Side an account naturally carries a positive balance on (mirrors the
// trial-balance report). A `balance` is shown signed on that side.
const NATURAL_SIDE = { asset: 'dr', expense: 'dr', liability: 'cr', equity: 'cr', income: 'cr' };
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// All-time net balance per account from posted journal entries (ACC-102).
async function balanceMap(workspaceId) {
  const rows = await JournalEntry.findAll({
    attributes: ['account_id', [fn('SUM', col('debit')), 'dr'], [fn('SUM', col('credit')), 'cr']],
    where: { workspace_id: workspaceId },
    group: ['account_id'],
    raw: true,
  });
  const map = new Map();
  for (const r of rows) map.set(r.account_id, { dr: Number(r.dr) || 0, cr: Number(r.cr) || 0 });
  return map;
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    type: r.type,
    system_key: r.system_key,
    description: r.description,
    is_active: !!r.is_active,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

function rethrowCodeConflict(err, code) {
  if (err instanceof UniqueConstraintError) {
    throw new ConflictError(`Account code "${code}" already exists in this workspace`);
  }
  throw err;
}

export const accountService = {
  async list(workspaceId, query) {
    await ensureDefaultChart(workspaceId);
    const rows = await accountRepository.list(workspaceId, query);
    const balances = await balanceMap(workspaceId);
    const data = rows.map((row) => {
      const p = project(row);
      const b = balances.get(p.id);
      const net = b ? round2(b.dr - b.cr) : 0; // +DR / −CR
      p.balance = (NATURAL_SIDE[p.type] || 'dr') === 'dr' ? net : round2(-net);
      return p;
    });
    return { data };
  },

  async getById(workspaceId, id) {
    const row = await accountRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Account');
    const entry_count = await accountRepository.countEntries(id, workspaceId);
    return { ...project(row), entry_count };
  },

  async create(workspaceId, data) {
    const code = String(data.code).trim();
    // Pre-check so we surface a clean 409 instead of the DB error.
    const existing = await accountRepository.findByCode(workspaceId, code);
    if (existing) {
      throw new ConflictError(`Account code "${code}" already exists in this workspace`);
    }
    try {
      const row = await accountRepository.create({
        workspace_id: workspaceId,
        code,
        name: String(data.name).trim(),
        type: data.type,
        description: blankToNull(data.description),
        is_active: data.is_active ?? true,
        // User-created accounts never carry a system_key — only the
        // default-chart seeder writes those. Force null so the client
        // can't claim to be a system account.
        system_key: null,
      });
      return this.getById(workspaceId, row.id);
    } catch (err) {
      rethrowCodeConflict(err, code);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await accountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Account');

    const next = {};
    if (data.code !== undefined) next.code = String(data.code).trim();
    if (data.name !== undefined) next.name = String(data.name).trim();
    if (data.description !== undefined) {
      next.description = blankToNull(data.description);
    }
    if (data.is_active !== undefined) next.is_active = !!data.is_active;

    // `type` is special. Changing it on an account with posted
    // entries would silently misclassify every prior posting in
    // financial reports. Refuse the change in that case; allow it
    // only when the account has never been used.
    if (data.type !== undefined && data.type !== existing.type) {
      const entryCount = await accountRepository.countEntries(id, workspaceId);
      if (entryCount > 0) {
        throw new ValidationError(
          `Cannot change the type of an account that has ${entryCount} journal entr${entryCount === 1 ? 'y' : 'ies'} — create a new account instead.`,
        );
      }
      // System accounts can't change type either — the posting service
      // resolves them by stable system_key and expects a fixed type.
      if (existing.system_key) {
        throw new ValidationError(`Cannot change the type of system account "${existing.system_key}"`);
      }
      next.type = data.type;
    }

    try {
      await accountRepository.update(id, workspaceId, next);
    } catch (err) {
      rethrowCodeConflict(err, next.code || existing.code);
    }
    return this.getById(workspaceId, id);
  },

  // Soft-delete an account.
  //
  // Refuse the delete when:
  //   - the account doesn't exist (404)
  //   - the account is a system account (system_key non-null) — the
  //     lazy chart seeder would just recreate it next request, and
  //     the posting service NEEDS it to resolve postings.
  //   - the account has any journal entries against it — that data
  //     would become orphaned in financial reports.
  //
  // The model is paranoid, so destroy() sets `deleted_at` rather than
  // dropping the row; this preserves referential integrity for any
  // historical join (audit trails, reports filtered by date range,
  // etc.) without leaving "ghost" entries.
  async remove(workspaceId, id) {
    const existing = await accountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Account');

    if (existing.system_key) {
      throw new ValidationError(
        `Cannot delete system account "${existing.system_key}" — the posting service depends on it.`,
      );
    }

    const entryCount = await accountRepository.countEntries(id, workspaceId);
    if (entryCount > 0) {
      throw new ValidationError(
        `Cannot delete an account with ${entryCount} journal entr${entryCount === 1 ? 'y' : 'ies'} — deactivate it instead (set is_active=false).`,
      );
    }

    // bank_accounts.chart_account_id is ON DELETE RESTRICT, but this is a soft
    // delete — the database never sees a DELETE, so the FK cannot protect us.
    // Guard here or a bank feed silently loses the account it posts into.
    const feedCount = await db.BankAccount.count({
      where: { workspace_id: workspaceId, chart_account_id: id },
    });
    if (feedCount > 0) {
      throw new ValidationError(
        `Cannot delete an account that backs ${feedCount} bank feed${feedCount === 1 ? '' : 's'} — remove the bank account first.`,
      );
    }

    await accountRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};
