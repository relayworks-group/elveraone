import { ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { writeJournal, splitInclusive } from '../accounting/posting/index.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { invoiceService } from '../invoice/invoice.service.js';
import { expenseService } from '../expense/expense.service.js';

const { Account, Invoice, Expense, Journal, BusinessSettings } = db;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
// Money comparisons need a tolerance: mysql2 returns DECIMAL as a string and
// two-decimal arithmetic accumulates half-cent noise.
const TOLERANCE = 0.005;

export const SOURCE_TYPE = 'bank_reconciliation';

/**
 * Reference resolvers for POST /v1/reconciliation/match (Jira 6.8).
 *
 * Each resolver decides what a match *means* in the ledger for its reference
 * type, and returns the journal the imported transaction should point at. The
 * three implemented types behave very differently on purpose:
 *
 *   account  — the only one that writes a `bank_reconciliation` journal.
 *   invoice  — writes nothing of its own; delegates to the invoice payment path.
 *   expense  — must NOT double-post; links, re-points, or settles the payable.
 *
 * All of them run inside the caller's transaction.
 */

async function gstRegistered(workspaceId, transaction) {
  const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId }, transaction });
  return !!settings?.is_gst_registered;
}

/**
 * Code a bank line straight to a chart account — the everyday case, and the
 * only resolver that posts its own journal.
 */
async function resolveAccount({
  workspaceId,
  txn,
  bank,
  amount,
  referenceId,
  gstTreatment,
  userId,
  transaction,
}) {
  const counter = await Account.findOne({
    where: { id: referenceId, workspace_id: workspaceId },
    transaction,
  });
  if (!counter) throw new ValidationError('reference_id is not an account in this workspace');
  if (!counter.is_active) throw new ValidationError(`Account "${counter.name}" is not active`);
  if (counter.id === bank.chart_account_id) {
    // Both legs would land on the same account: a zero-effect journal that looks
    // reconciled but records nothing.
    throw new ValidationError('Cannot reconcile a transaction against its own bank account');
  }

  const abs = round2(Math.abs(amount));
  const moneyIn = amount > 0;

  // GST only comes out of profit-and-loss lines. A transfer, a loan repayment or
  // an owner drawing hits a balance-sheet account and carries no GST — splitting
  // there would invent an input credit that does not exist.
  const isPnl = moneyIn ? counter.type === 'income' : counter.type === 'expense';
  const registered = await gstRegistered(workspaceId, transaction);
  const splitGst = isPnl && gstTreatment === 'inclusive' && registered;

  const lines = [];
  if (splitGst) {
    const { ex_gst: exGst, gst } = splitInclusive(abs, true);
    const chart = await ensureDefaultChart(workspaceId, { transaction });
    if (moneyIn) {
      lines.push({ account_id: bank.chart_account_id, debit: abs, description: txn.description });
      lines.push({ account_id: counter.id, credit: exGst });
      if (gst > 0) lines.push({ account_id: chart.get('gst_collected').id, credit: gst });
    } else {
      lines.push({ account_id: counter.id, debit: exGst, description: txn.description });
      if (gst > 0) lines.push({ account_id: chart.get('gst_paid').id, debit: gst });
      lines.push({ account_id: bank.chart_account_id, credit: abs });
    }
  } else if (moneyIn) {
    lines.push({ account_id: bank.chart_account_id, debit: abs, description: txn.description });
    lines.push({ account_id: counter.id, credit: abs });
  } else {
    lines.push({ account_id: counter.id, debit: abs, description: txn.description });
    lines.push({ account_id: bank.chart_account_id, credit: abs });
  }

  const { journal } = await writeJournal(
    workspaceId,
    {
      date: txn.date,
      memo: (txn.description || 'Bank reconciliation').slice(0, 255),
      sourceType: SOURCE_TYPE,
      sourceId: txn.id,
      lines,
      userId,
    },
    { transaction },
  );

  return { journalId: journal.id, matchedReferenceId: counter.id };
}

/**
 * Settle an invoice from a bank receipt.
 *
 * Delegates to invoiceService.recordPayment rather than writing a journal —
 * that path already handles the accrual AR back-fill, the cash-basis income
 * split and the GST pro-rata on partial payments. Duplicating any of it here
 * would create a second revenue-recognition path that drifts on the first
 * change to either.
 */
async function resolveInvoice({ workspaceId, txn, bank, amount, referenceId, userId, transaction }) {
  const invoice = await Invoice.findOne({
    where: { id: referenceId, workspace_id: workspaceId },
    transaction,
  });
  if (!invoice) throw new ValidationError('reference_id is not an invoice in this workspace');
  if (invoice.status === 'void') {
    throw new ValidationError('Cannot reconcile against a voided invoice');
  }
  if (amount <= 0) {
    // A payment out is a refund, which is a different economic event with a
    // different journal — out of scope here rather than silently mis-posted.
    throw new ValidationError('Only a money-in transaction can pay an invoice');
  }

  const remaining = round2(Number(invoice.total) - Number(invoice.paid_amount || 0));
  const abs = round2(amount);
  if (abs - remaining > TOLERANCE) {
    throw new ValidationError(
      `Transaction exceeds the invoice balance — owed ${remaining.toFixed(2)}, received ${abs.toFixed(2)}`,
    );
  }

  const result = await invoiceService.recordPayment(
    workspaceId,
    invoice.id,
    {
      amount: abs,
      payment_date: txn.date,
      // A chart-of-accounts id, NOT the bank_accounts row: postInvoicePayment
      // resolves it as the asset leg and hard-requires type='asset'. This is
      // why bank_accounts.chart_account_id is validated as an asset on create.
      bank_account_id: bank.chart_account_id,
      payment_method: 'bank_transfer',
      note: txn.description || null,
    },
    { userId, transaction },
  );

  return { journalId: result.journal_id, matchedReferenceId: invoice.id };
}

/**
 * Tie a bank line to an expense that was already recorded.
 *
 * The expense posted its own journal when it was created (DR bucket ex-GST /
 * DR gst_paid / CR funding account), so the danger here is double-counting.
 * Three cases, and only one of them writes a journal:
 *
 *   C1 funded from Accounts Payable — the bill was recognised but never paid.
 *      Settling it is a genuinely separate event: DR AP / CR bank, no GST
 *      (the input credit was claimed at recognition).
 *   C2 funded from this very bank account — already correct. Link only; no
 *      journal is written at all.
 *   C3 funded from a different asset account — the expense defaulted to Cash at
 *      Bank but the money actually left another account. Re-point it so exactly
 *      one journal survives, correctly funded.
 */
async function resolveExpense({ workspaceId, txn, bank, amount, referenceId, userId, transaction }) {
  const expense = await Expense.findOne({
    where: { id: referenceId, workspace_id: workspaceId },
    transaction,
  });
  if (!expense) throw new ValidationError('reference_id is not an expense in this workspace');
  if (amount >= 0) {
    throw new ValidationError('Only a money-out transaction can be matched to an expense');
  }

  const abs = round2(Math.abs(amount));
  const total = round2(Number(expense.total));
  if (Math.abs(abs - total) > TOLERANCE) {
    // Part-paying an expense is not modelled — there is no expense equivalent of
    // invoice.paid_amount, so a partial match would leave no record of the rest.
    throw new ValidationError(
      `Transaction does not match the expense total — expense ${total.toFixed(2)}, transaction ${abs.toFixed(2)}`,
    );
  }

  const chart = await ensureDefaultChart(workspaceId, { transaction });
  const apAccountId = chart.get('accounts_payable').id;
  const fundedFrom = expense.paid_from_account_id || chart.get('cash_at_bank').id;

  // ── C1: an unpaid bill. Settle the payable against the bank. ──
  if (fundedFrom === apAccountId) {
    const { journal } = await writeJournal(
      workspaceId,
      {
        date: txn.date,
        memo: `Payment: ${expense.payee}`.slice(0, 255),
        sourceType: SOURCE_TYPE,
        sourceId: txn.id,
        lines: [
          { account_id: apAccountId, debit: abs, description: txn.description },
          { account_id: bank.chart_account_id, credit: abs },
        ],
        userId,
      },
      { transaction },
    );
    return { journalId: journal.id, matchedReferenceId: expense.id };
  }

  // ── C2 / C3: already an asset-funded expense. Link, re-pointing if needed. ──
  // reconcileToBankAccount is a no-op when the account already matches (C2), so
  // C2 writes nothing and C3 re-derives the single expense journal.
  const journalId = await expenseService.reconcileToBankAccount(workspaceId, expense.id, {
    chartAccountId: bank.chart_account_id,
    userId,
    transaction,
  });

  if (!journalId) {
    // An expense recorded before the posting service existed. Rather than
    // pretend, refuse — an unposted expense needs fixing, not reconciling.
    throw new ValidationError('This expense has no ledger journal — edit and re-save it first');
  }
  return { journalId, matchedReferenceId: expense.id };
}

function notSupported(type) {
  return async () => {
    throw new ValidationError(`Matching to ${type} is not supported yet`, {
      reference_type: type,
    });
  };
}

export const referenceResolvers = {
  account: resolveAccount,
  invoice: resolveInvoice,
  expense: resolveExpense,
  // Reserved by the schema and the column so adding it later needs no migration.
  // Storefront/POS orders settle through the Stripe payout flow, which is a
  // different shape (one payout covers many orders, net of fees).
  order: notSupported('an order'),
};

/**
 * Can this match be undone by deleting a journal?
 *
 * Only journals this module wrote. An invoice match created an InvoicePayment
 * and moved the invoice's status — reversing that is invoice-domain work, not
 * something to half-do from here.
 */
export async function findReversibleJournal(workspaceId, txn, transaction) {
  if (txn.matched_reference_type === 'invoice') return { reversible: false, journal: null };
  const journal = await Journal.findOne({
    where: { workspace_id: workspaceId, source_type: SOURCE_TYPE, source_id: txn.id },
    transaction,
  });
  // No journal of ours: either an expense link-only match (C2/C3) or nothing
  // was posted. Either way, clearing the link is enough.
  return { reversible: true, journal };
}
