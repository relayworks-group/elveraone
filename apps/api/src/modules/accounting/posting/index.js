import { UniqueConstraintError } from 'sequelize';
import { db } from '../../../db/models/index.js';
import { sequelize } from '../../../db/connection.js';
import { generateId } from '../../../lib/ids.js';
import { logger } from '../../../lib/logger.js';
import { ensureDefaultChart } from '../chart.js';
import { postOrderSale } from '../posting.service.js';
import { postInvoicePayment } from '../invoice-payment-posting.js';

const { Journal, JournalEntry, BusinessSettings, Account } = db;

/**
 * Unified posting service — the single entry point the rest of the
 * platform uses to translate a domain event into a balanced double-
 * entry journal.
 *
 * Supported event types:
 *
 *   { type: 'sale_completed',  order, items }
 *   { type: 'invoice_paid',    payment, invoice }
 *   { type: 'expense_recorded', expense }       (new in 7.x)
 *   { type: 'payrun_processed', payrun }        (new in 7.x)
 *
 * Two cross-cutting concerns the facade handles uniformly:
 *
 *   1. **Cash vs accrual basis.** Resolved per-workspace from
 *      `business_settings.accounting_basis`. The `invoice_paid` and
 *      `expense_recorded` handlers branch on it; sale + payrun don't
 *      (they're cash-equivalent moments either way).
 *
 *   2. **No double-posting on replay.** Every journal carries a
 *      `(source_type, source_id)` tuple that's UNIQUE within a
 *      workspace. Replaying the same event short-circuits to the
 *      existing journal with `{ replayed: true }` — the caller can
 *      log/observe but no second journal lands.
 *
 * All handlers accept `{ transaction, userId }` via `opts` so the
 * post can be atomic with the caller's outer write (e.g. flipping an
 * invoice status in the same transaction as posting its payment).
 */

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * AU GST split — decomposes a GST-inclusive amount into ex-GST and
 * embedded GST. When `gstRegistered` is false the entire amount goes
 * to the body and GST is zero.
 */
export function splitInclusive(amount, gstRegistered, taxRate = 10) {
  const a = round2(amount);
  if (!gstRegistered || a === 0) return { ex_gst: a, gst: 0 };
  const rate = Number(taxRate) || 10;
  const gst = round2(a * (rate / (100 + rate)));
  return { ex_gst: round2(a - gst), gst };
}

/**
 * Internal — load business settings (accounting basis + GST flag)
 * with sensible defaults. Most workspaces won't have a row yet on
 * first call; the chart seeder doesn't create one.
 */
async function loadSettings(workspaceId, { transaction } = {}) {
  const row = await BusinessSettings.findOne({
    where: { workspace_id: workspaceId },
    transaction,
  });
  return {
    basis: row?.accounting_basis === 'cash' ? 'cash' : 'accrual',
    gstRegistered: !!row?.is_gst_registered,
  };
}

/**
 * Internal — write a balanced journal in one shot. Catches the
 * UNIQUE constraint to make replays idempotent without leaking the
 * Sequelize error.
 *
 * `lines` is an array of `{ account_id, debit, credit, description }`.
 * Either `debit` or `credit` per line, both rounded to 2dp here.
 */
export async function writeJournal(
  workspaceId,
  { date, memo, sourceType, sourceId, lines, userId },
  { transaction } = {},
) {
  let journal;
  try {
    journal = await Journal.create(
      {
        workspace_id: workspaceId,
        date,
        memo,
        source_type: sourceType,
        source_id: sourceId,
        posted_by_user_id: userId || null,
      },
      { transaction },
    );
  } catch (err) {
    if (err instanceof UniqueConstraintError && sourceId) {
      const existing = await Journal.findOne({
        where: { workspace_id: workspaceId, source_type: sourceType, source_id: sourceId },
        transaction,
      });
      return { journal: existing, replayed: true };
    }
    throw err;
  }

  const debitSum = round2(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const creditSum = round2(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (debitSum !== creditSum) {
    const err = new Error(
      `posting: journal does not balance for ${sourceType}/${sourceId} (DR ${debitSum} vs CR ${creditSum})`,
    );
    err.code = 'journal_unbalanced';
    throw err;
  }
  if (debitSum === 0) {
    const err = new Error(`posting: journal totals are zero for ${sourceType}/${sourceId}`);
    err.code = 'journal_empty';
    throw err;
  }

  // bulkCreate skips model `beforeCreate` hooks unless we pass
  // `individualHooks: true` (which would round-trip every line
  // through the hook chain — slow). Mint ids in the map instead.
  await JournalEntry.bulkCreate(
    lines.map((l) => ({
      id: generateId(),
      workspace_id: workspaceId,
      journal_id: journal.id,
      account_id: l.account_id,
      debit: round2(l.debit || 0),
      credit: round2(l.credit || 0),
      description: l.description || null,
    })),
    { transaction },
  );

  return { journal, replayed: false };
}

/**
 * Resolve { system_key → Account } with hard failure on missing keys.
 */
export async function resolveAccounts(workspaceId, keys, { transaction } = {}) {
  const all = await ensureDefaultChart(workspaceId, { transaction });
  const out = {};
  for (const k of keys) {
    const acc = all.get(k);
    if (!acc) {
      const err = new Error(`Missing system account: ${k}`);
      err.code = 'system_account_missing';
      throw err;
    }
    out[k] = acc;
  }
  return out;
}

// ── Handler: expense_recorded ────────────────────────────────────
//
// Accrual basis:
//   DR  Expense account              ex-GST amount
//   DR  GST Paid (input credits)     embedded GST
//   CR  Accounts Payable             total inclusive
//
// Cash basis (paid at recording time):
//   DR  Expense account              ex-GST amount
//   DR  GST Paid (input credits)     embedded GST
//   CR  Bank (selected account)      total inclusive
//
// The two diverge only on the funding side — recognising the expense
// + GST happens on either basis. We model AP/Bank as a CHOICE so the
// caller can route an "already paid out of pocket" expense to Bank
// even on accrual.

async function handleExpense(event, opts = {}) {
  const { expense } = event;
  if (!expense?.workspace_id) {
    throw new Error('posting: expense_recorded missing workspace_id');
  }
  const workspaceId = expense.workspace_id;
  const total = round2(Number(expense.total));
  if (total <= 0) {
    throw new Error('posting: expense total must be positive');
  }

  const settings = await loadSettings(workspaceId, opts);
  // A GST-free expense (bank fees, wages on-cost, overseas supplier) carries
  // no input credit even for a GST-registered workspace.
  const gstApplies = settings.gstRegistered && !expense.gst_free;
  const { ex_gst, gst } = splitInclusive(total, gstApplies);

  // `account_id` is the expense bucket (5xxx); `paid_from_account_id`
  // is what was paid out (1xxx). Defaults: operating_expenses /
  // cash_at_bank. AP routing happens via paid_from_account_id when
  // accrual + unpaid (caller wires accounts_payable).
  const keys = ['operating_expenses', 'gst_paid', 'cash_at_bank', 'accounts_receivable'];
  const acc = await resolveAccounts(workspaceId, keys, opts);

  const expenseAccountId = expense.account_id || acc.operating_expenses.id;
  const fundingAccountId = expense.paid_from_account_id || acc.cash_at_bank.id;

  // Validate user-supplied account ids belong to this workspace.
  if (expense.account_id || expense.paid_from_account_id) {
    const ids = [expense.account_id, expense.paid_from_account_id].filter(Boolean);
    const rows = await Account.findAll({
      where: { workspace_id: workspaceId, id: ids },
      transaction: opts.transaction,
      attributes: ['id'],
      raw: true,
    });
    if (rows.length !== ids.length) {
      throw new Error('posting: expense references an account that is not in this workspace');
    }
  }

  const lines = [{ account_id: expenseAccountId, debit: ex_gst, description: expense.memo || 'Expense' }];
  if (gst > 0) {
    lines.push({ account_id: acc.gst_paid.id, debit: gst, description: 'GST 10% input credit' });
  }
  lines.push({ account_id: fundingAccountId, credit: total, description: expense.payee || 'Paid' });

  const res = await writeJournal(
    workspaceId,
    {
      date: expense.date || new Date().toISOString().slice(0, 10),
      memo: expense.memo || `Expense — ${expense.payee || 'unspecified'}`,
      sourceType: 'expense',
      sourceId: expense.id,
      lines,
      userId: opts.userId,
    },
    opts,
  );
  logger.info(
    {
      workspaceId,
      expenseId: expense.id,
      journalId: res.journal?.id,
      basis: settings.basis,
      total,
      replayed: res.replayed,
    },
    'expense posted',
  );
  return res;
}

// ── Handler: payrun_processed ────────────────────────────────────
//
// A simplified pay-run journal (one row per pay-run):
//
//   DR  Wages & Salaries             gross wages (= net + PAYG)
//   DR  Superannuation Expense       super contribution
//   CR  PAYG Withholding Payable     PAYG withheld (owed to ATO)
//   CR  Superannuation Payable       super (owed to fund)
//   CR  Bank (selected account)      net wages (the actual cash out)
//
// `gross + super = bank_out + payg + super_payable` simplifies to
// `gross = bank_out + payg` since super expense matches super payable
// (DR = CR on that pair).
//
// Cash vs accrual: pay-runs are a cash event by their nature — wages
// are recognised as the cost is incurred AND paid. We don't branch.

async function handlePayrun(event, opts = {}) {
  const { payrun } = event;
  if (!payrun?.workspace_id) {
    throw new Error('posting: payrun_processed missing workspace_id');
  }
  const workspaceId = payrun.workspace_id;

  const gross = round2(Number(payrun.gross_wages));
  const payg = round2(Number(payrun.payg_withheld || 0));
  const superAmount = round2(Number(payrun.super_amount || 0));
  const netPay = round2(gross - payg);
  if (gross <= 0) {
    throw new Error('posting: payrun gross_wages must be positive');
  }
  if (netPay < 0) {
    throw new Error('posting: payrun payg_withheld exceeds gross_wages');
  }

  const acc = await resolveAccounts(
    workspaceId,
    ['wages_expense', 'super_expense', 'payg_withholding_payable', 'super_payable', 'cash_at_bank'],
    opts,
  );
  const fundingAccountId = payrun.paid_from_account_id || acc.cash_at_bank.id;

  if (payrun.paid_from_account_id) {
    const row = await Account.findOne({
      where: { workspace_id: workspaceId, id: payrun.paid_from_account_id },
      transaction: opts.transaction,
      attributes: ['id'],
      raw: true,
    });
    if (!row) {
      throw new Error('posting: payrun paid_from_account_id not in this workspace');
    }
  }

  const lines = [{ account_id: acc.wages_expense.id, debit: gross, description: 'Gross wages' }];
  if (superAmount > 0) {
    lines.push({
      account_id: acc.super_expense.id,
      debit: superAmount,
      description: 'Super contribution',
    });
    lines.push({
      account_id: acc.super_payable.id,
      credit: superAmount,
      description: 'Super payable to fund',
    });
  }
  if (payg > 0) {
    lines.push({
      account_id: acc.payg_withholding_payable.id,
      credit: payg,
      description: 'PAYG withheld',
    });
  }
  if (netPay > 0) {
    lines.push({
      account_id: fundingAccountId,
      credit: netPay,
      description: payrun.memo || 'Net wages paid',
    });
  }

  const res = await writeJournal(
    workspaceId,
    {
      date: payrun.date || new Date().toISOString().slice(0, 10),
      memo: payrun.memo || `Pay-run ${payrun.id}`,
      sourceType: 'payroll',
      sourceId: payrun.id,
      lines,
      userId: opts.userId,
    },
    opts,
  );
  logger.info(
    {
      workspaceId,
      payrunId: payrun.id,
      journalId: res.journal?.id,
      gross,
      payg,
      super: superAmount,
      replayed: res.replayed,
    },
    'payrun posted',
  );
  return res;
}

// ── Facade ────────────────────────────────────────────────────────

export const postingService = {
  splitInclusive,

  /**
   * Main entry point. Routes to the right handler by event.type and
   * returns `{ journal, replayed }`.
   */
  async post(event, opts = {}) {
    if (!event || typeof event !== 'object' || !event.type) {
      throw new Error('posting.post: event.type required');
    }
    switch (event.type) {
      case 'sale_completed':
        return postOrderSale(event.order, event.items || [], opts);
      case 'invoice_paid':
        return postInvoicePayment(event.payment, event.invoice, opts);
      case 'expense_recorded':
        return handleExpense(event, opts);
      case 'payrun_processed':
        return handlePayrun(event, opts);
      default:
        throw new Error(`posting.post: unknown event type "${event.type}"`);
    }
  },

  /**
   * Convenience wrapper that opens its own transaction when the
   * caller doesn't pass one. Useful for ad-hoc admin posts (manual
   * back-fills) where there's no surrounding write.
   */
  async postInTransaction(event, opts = {}) {
    if (opts.transaction) return this.post(event, opts);
    return sequelize.transaction((t) => this.post(event, { ...opts, transaction: t }));
  },
};

// Re-export the individual handlers so existing call-sites still work
// without going through the dispatcher.
export { postOrderSale, postInvoicePayment, handleExpense, handlePayrun };
