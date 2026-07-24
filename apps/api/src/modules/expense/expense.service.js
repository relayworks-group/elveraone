import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { postingService } from '../accounting/posting/index.js';
import { expenseRepository } from './expense.repository.js';

const { Expense, Account, Journal, JournalEntry } = db;

// Fields that, when changed, invalidate the posted journal and force a
// re-derivation. Editing a payee/description/attachment does not.
const FINANCIAL_FIELDS = ['total', 'date', 'gst_free', 'account_id', 'paid_from_account_id'];

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    payee: r.payee,
    description: r.description,
    category: r.category,
    date: r.date,
    total: Number(r.total),
    gst_free: !!r.gst_free,
    account_id: r.account_id,
    paid_from_account_id: r.paid_from_account_id,
    attachments: r.attachments || [],
    reference: r.reference,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

// Every account id supplied by the client must belong to this workspace —
// surfaced as a clean 422 before the posting service (which throws a generic
// 500-shaped error).
async function assertAccountsInWorkspace(workspaceId, ids) {
  const present = ids.filter(Boolean);
  if (present.length === 0) return;
  const rows = await Account.findAll({
    where: { workspace_id: workspaceId, id: { [Op.in]: present } },
    attributes: ['id'],
    raw: true,
  });
  if (rows.length !== present.length) {
    throw new ValidationError('account_id or paid_from_account_id is not in this workspace');
  }
}

// The event shape the posting facade expects (it reads `memo`, not
// `description`, and derives GST from `gst_free`).
function toPostingEvent(expense) {
  return {
    type: 'expense_recorded',
    expense: {
      id: expense.id,
      workspace_id: expense.workspace_id,
      total: Number(expense.total),
      date: expense.date,
      account_id: expense.account_id || null,
      paid_from_account_id: expense.paid_from_account_id || null,
      gst_free: !!expense.gst_free,
      memo: expense.description || null,
      payee: expense.payee,
    },
  };
}

// Drop the expense's journal + entries so it can be re-posted from the
// current state (edit) or removed entirely (delete).
async function deleteExpenseJournal(workspaceId, expenseId, transaction) {
  const journals = await Journal.findAll({
    where: { workspace_id: workspaceId, source_type: 'expense', source_id: expenseId },
    attributes: ['id'],
    transaction,
  });
  if (journals.length === 0) return;
  const journalIds = journals.map((j) => j.id);
  await JournalEntry.destroy({ where: { journal_id: { [Op.in]: journalIds } }, transaction });
  await Journal.destroy({ where: { id: { [Op.in]: journalIds } }, transaction });
}

export const expenseService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await expenseRepository.list(workspaceId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await expenseRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Expense');
    return project(row);
  },

  async create(workspaceId, data, ctx = {}) {
    await assertAccountsInWorkspace(workspaceId, [data.account_id, data.paid_from_account_id]);

    const created = await sequelize.transaction(async (t) => {
      const expense = await Expense.create(
        {
          workspace_id: workspaceId,
          payee: String(data.payee).trim(),
          description: blankToNull(data.description),
          category: blankToNull(data.category),
          date: data.date,
          total: data.total,
          gst_free: !!data.gst_free,
          account_id: data.account_id || null,
          paid_from_account_id: data.paid_from_account_id || null,
          attachments: data.attachments || [],
          reference: blankToNull(data.reference),
          created_by_user_id: ctx.userId || null,
        },
        { transaction: t },
      );
      await postingService.post(toPostingEvent(expense), { transaction: t, userId: ctx.userId });
      return expense;
    });
    return project(created);
  },

  async update(workspaceId, id, data, ctx = {}) {
    const existing = await expenseRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Expense');

    if (data.account_id !== undefined || data.paid_from_account_id !== undefined) {
      await assertAccountsInWorkspace(workspaceId, [
        data.account_id !== undefined ? data.account_id : existing.account_id,
        data.paid_from_account_id !== undefined ? data.paid_from_account_id : existing.paid_from_account_id,
      ]);
    }

    const next = {};
    if (data.payee !== undefined) next.payee = String(data.payee).trim();
    if (data.description !== undefined) next.description = blankToNull(data.description);
    if (data.category !== undefined) next.category = blankToNull(data.category);
    if (data.date !== undefined) next.date = data.date;
    if (data.total !== undefined) next.total = data.total;
    if (data.gst_free !== undefined) next.gst_free = !!data.gst_free;
    if (data.account_id !== undefined) next.account_id = data.account_id || null;
    if (data.paid_from_account_id !== undefined)
      next.paid_from_account_id = data.paid_from_account_id || null;
    if (data.attachments !== undefined) next.attachments = data.attachments || [];
    if (data.reference !== undefined) next.reference = blankToNull(data.reference);

    const financialChanged = FINANCIAL_FIELDS.some(
      (f) => next[f] !== undefined && String(next[f]) !== String(existing[f]),
    );

    await sequelize.transaction(async (t) => {
      await existing.update(next, { transaction: t });
      if (financialChanged) {
        // Re-derive the journal from the updated expense: the expense fully
        // owns its journal, so the cleanest correct path is drop + repost.
        await deleteExpenseJournal(workspaceId, id, t);
        await postingService.post(toPostingEvent(existing), { transaction: t, userId: ctx.userId });
      }
    });

    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await expenseRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Expense');
    await sequelize.transaction(async (t) => {
      await deleteExpenseJournal(workspaceId, id, t);
      await existing.destroy({ transaction: t });
    });
    return { id, deleted: true };
  },
};
