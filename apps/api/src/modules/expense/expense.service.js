import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { expenseRepository, encodeCursor } from './expense.repository.js';
import { postingService, getBusinessContext } from '../journal/posting.service.js';
import { round2, gstFromInclusive } from '../journal/gst.js';

const { sequelize, Expense, Account } = db;

/** Split a GST-inclusive total into subtotal + GST based on status/registration. */
function computeAmounts({ total, gst_amount, gst_status }, isGstRegistered) {
  const grandTotal = round2(total);
  let gst = 0;
  if (gst_amount != null) {
    gst = round2(gst_amount);
  } else if (gst_status === 'taxable' && isGstRegistered) {
    gst = gstFromInclusive(grandTotal);
  }
  if (gst > grandTotal) gst = 0;
  return { subtotal: round2(grandTotal - gst), gst_amount: gst, total: grandTotal };
}

async function assertAccountOwned(workspaceId, accountId, t) {
  if (!accountId) return;
  const account = await Account.findOne({
    where: { id: accountId, workspace_id: workspaceId },
    transaction: t,
  });
  if (!account) throw new ValidationError('Referenced account does not belong to this workspace');
}

export const expenseService = {
  async list(workspaceId, query) {
    const { q, status, from, to, cursor, limit } = query;
    const rows = await expenseRepository.list(workspaceId, { q, status, from, to, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await expenseRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Expense');
    return row;
  },

  /** Create an expense and post its journal atomically (story 8.3). */
  async create(workspaceId, userId, data) {
    const created = await sequelize.transaction(async (t) => {
      const ctx = await getBusinessContext(workspaceId, t);
      await assertAccountOwned(workspaceId, data.category_account_id, t);
      await assertAccountOwned(workspaceId, data.payment_account_id, t);

      const amounts = computeAmounts(data, ctx.isGstRegistered);
      const expense = await Expense.create(
        {
          workspace_id: workspaceId,
          vendor_name: data.vendor_name || null,
          category_account_id: data.category_account_id || null,
          payment_account_id: data.payment_account_id || null,
          expense_date: data.expense_date,
          description: data.description || null,
          reference: data.reference || null,
          gst_status: data.gst_status,
          status: data.status,
          attachments: data.attachments || null,
          ...amounts,
        },
        { transaction: t },
      );

      const entry = await postingService.postExpense(
        workspaceId,
        { expense, entry_date: expense.expense_date, created_by: userId },
        t,
      );
      await expense.update({ journal_entry_id: entry.id }, { transaction: t });
      return expense;
    });
    // Return the instance built inside the transaction — avoids a read-after-commit
    // that can miss its own write on a pooled connection.
    return created;
  },

  /**
   * Update mutable expense fields. Financial amounts are recomputed from the
   * new total/GST, but the already-posted journal entry is not re-posted here
   * (ledger reversal is out of EPIC 8 scope).
   */
  async update(workspaceId, id, data) {
    const existing = await expenseRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Expense');

    await sequelize.transaction(async (t) => {
      await assertAccountOwned(workspaceId, data.category_account_id, t);
      await assertAccountOwned(workspaceId, data.payment_account_id, t);

      const next = { ...data };
      const financialChanged =
        data.total !== undefined || data.gst_amount !== undefined || data.gst_status !== undefined;
      if (financialChanged) {
        const ctx = await getBusinessContext(workspaceId, t);
        const amounts = computeAmounts(
          {
            total: data.total ?? existing.total,
            gst_amount: data.gst_amount,
            gst_status: data.gst_status ?? existing.gst_status,
          },
          ctx.isGstRegistered,
        );
        Object.assign(next, amounts);
      }
      await existing.update(next, { transaction: t });
    });

    return existing;
  },

  async remove(workspaceId, id) {
    const existing = await expenseRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Expense');
    await expenseRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};
