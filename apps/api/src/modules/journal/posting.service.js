/**
 * Posting service — the single place double-entry journals are created.
 *
 * A domain event (POS sale, expense recorded, purchase received, manual entry)
 * is turned into a balanced JournalEntry + Transaction lines against the
 * workspace chart of accounts. Every entry:
 *   - asserts Σdebits === Σcredits (in integer cents);
 *   - is deduped by (source_type, source_id) so replaying an event is a no-op;
 *   - records the accounting basis (cash/accrual) taken from BusinessSettings.
 *
 * All functions require an open Sequelize transaction `t` — posting is always
 * part of the atomic write that produced the source row.
 */
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { AppError, ValidationError } from '../../lib/errors.js';
import { accountRepository } from '../account/account.repository.js';
import { SYSTEM_CODES } from '../account/default-accounts.js';
import { round2, cents, gstFromExclusive } from './gst.js';

const { JournalEntry, Transaction, BusinessSettings } = db;

/** Read the workspace accounting basis + GST registration. */
export async function getBusinessContext(workspaceId, t) {
  const settings = await BusinessSettings.findOne({
    where: { workspace_id: workspaceId },
    transaction: t,
  });
  return {
    basis: settings?.accounting_basis || 'accrual',
    isGstRegistered: settings ? settings.is_gst_registered : false,
  };
}

async function resolveSystemAccount(workspaceId, code, t) {
  const account = await accountRepository.findByCode(workspaceId, code, { transaction: t });
  if (!account) {
    throw new AppError(
      `Chart of accounts is not set up (missing system account ${code}). ` +
        'Seed it via POST /v1/accounts/seed-defaults first.',
      409,
      'accounts_not_seeded',
    );
  }
  return account;
}

/**
 * Create a balanced journal entry from explicit lines. Returns the existing
 * entry unchanged if one already exists for (source_type, source_id).
 */
export async function postJournal(
  workspaceId,
  { source_type, source_id, entry_date, memo, basis, created_by, lines },
  t,
) {
  if (source_id) {
    const existing = await JournalEntry.findOne({
      where: { workspace_id: workspaceId, source_type, source_id },
      transaction: t,
    });
    if (existing) return existing;
  }

  const clean = lines.filter((l) => cents(l.debit || 0) !== 0 || cents(l.credit || 0) !== 0);
  if (clean.length < 2) {
    throw new ValidationError('A journal entry needs at least two non-zero lines');
  }

  const totalDebit = clean.reduce((s, l) => s + cents(l.debit || 0), 0);
  const totalCredit = clean.reduce((s, l) => s + cents(l.credit || 0), 0);
  if (totalDebit !== totalCredit) {
    throw new ValidationError('Journal entry does not balance', {
      total_debit: totalDebit / 100,
      total_credit: totalCredit / 100,
    });
  }

  const entry = await JournalEntry.create(
    {
      id: generateId(),
      workspace_id: workspaceId,
      entry_date,
      memo: memo || null,
      source_type,
      source_id: source_id || null,
      basis,
      status: 'posted',
      created_by: created_by || null,
    },
    { transaction: t },
  );

  for (const l of clean) {
    await Transaction.create(
      {
        id: generateId(),
        workspace_id: workspaceId,
        journal_entry_id: entry.id,
        account_id: l.account_id,
        debit: round2(l.debit || 0),
        credit: round2(l.credit || 0),
        description: l.description || null,
      },
      { transaction: t },
    );
  }

  return entry;
}

/**
 * sale.completed — POS / storefront sale that has been paid.
 * Dr Bank (total), Cr Revenue (net), Cr GST collected, and (if cost is known)
 * Dr COGS / Cr Inventory.
 */
export async function postSale(workspaceId, { order, costOfGoods = 0, entry_date, created_by }, t) {
  const ctx = await getBusinessContext(workspaceId, t);
  const bank = await resolveSystemAccount(workspaceId, SYSTEM_CODES.BANK, t);
  const revenue = await resolveSystemAccount(workspaceId, SYSTEM_CODES.SALES_REVENUE, t);

  const lines = [
    {
      account_id: bank.id,
      debit: round2(order.total),
      credit: 0,
      description: `Sale ${order.order_number}`,
    },
    {
      account_id: revenue.id,
      debit: 0,
      credit: round2(order.subtotal),
      description: 'Sales revenue',
    },
  ];

  const gst = round2(order.gst_amount);
  if (gst > 0) {
    const gstCollected = await resolveSystemAccount(workspaceId, SYSTEM_CODES.GST_COLLECTED, t);
    lines.push({ account_id: gstCollected.id, debit: 0, credit: gst, description: 'GST collected' });
  }

  const cost = round2(costOfGoods);
  if (cost > 0) {
    const cogs = await resolveSystemAccount(workspaceId, SYSTEM_CODES.COGS, t);
    const inventory = await resolveSystemAccount(workspaceId, SYSTEM_CODES.INVENTORY, t);
    lines.push({ account_id: cogs.id, debit: cost, credit: 0, description: 'Cost of goods sold' });
    lines.push({ account_id: inventory.id, debit: 0, credit: cost, description: 'Inventory reduction' });
  }

  return postJournal(
    workspaceId,
    {
      source_type: 'sale',
      source_id: order.id,
      entry_date,
      memo: `POS sale ${order.order_number}`,
      basis: ctx.basis,
      created_by,
      lines,
    },
    t,
  );
}

/**
 * expense.recorded — Dr expense category (net), Dr GST paid, Cr Bank (if paid)
 * or Cr Accounts Payable (if unpaid). Amounts come pre-computed on the expense.
 */
export async function postExpense(workspaceId, { expense, entry_date, created_by }, t) {
  const ctx = await getBusinessContext(workspaceId, t);
  const subtotal = round2(expense.subtotal);
  const gst = round2(expense.gst_amount);
  const total = round2(expense.total);

  const categoryId = expense.category_account_id
    ? expense.category_account_id
    : (await resolveSystemAccount(workspaceId, SYSTEM_CODES.GENERAL_EXPENSE, t)).id;

  const lines = [
    {
      account_id: categoryId,
      debit: subtotal,
      credit: 0,
      description: expense.description || 'Expense',
    },
  ];

  if (gst > 0) {
    const gstPaid = await resolveSystemAccount(workspaceId, SYSTEM_CODES.GST_PAID, t);
    lines.push({ account_id: gstPaid.id, debit: gst, credit: 0, description: 'GST paid' });
  }

  let creditAccountId;
  if (expense.status === 'paid' && expense.payment_account_id) {
    creditAccountId = expense.payment_account_id;
  } else {
    const code = expense.status === 'paid' ? SYSTEM_CODES.BANK : SYSTEM_CODES.ACCOUNTS_PAYABLE;
    creditAccountId = (await resolveSystemAccount(workspaceId, code, t)).id;
  }
  lines.push({
    account_id: creditAccountId,
    debit: 0,
    credit: total,
    description: expense.vendor_name || 'Expense',
  });

  return postJournal(
    workspaceId,
    {
      source_type: 'expense',
      source_id: expense.id,
      entry_date,
      memo: `Expense${expense.reference ? ` ${expense.reference}` : ''}`,
      basis: ctx.basis,
      created_by,
      lines,
    },
    t,
  );
}

/**
 * purchase.received — stock received against a PO.
 * Dr Inventory (cost), Dr GST paid, Cr Accounts Payable. `receiptId` is unique
 * per receipt so partial receipts each get their own (non-colliding) entry.
 */
export async function postPurchaseReceipt(
  workspaceId,
  { receiptId, purchaseOrder, receiptSubtotal, entry_date, created_by },
  t,
) {
  const ctx = await getBusinessContext(workspaceId, t);
  const subtotal = round2(receiptSubtotal);
  const gst = ctx.isGstRegistered ? gstFromExclusive(subtotal) : 0;
  const total = round2(subtotal + gst);

  const inventory = await resolveSystemAccount(workspaceId, SYSTEM_CODES.INVENTORY, t);
  const payable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.ACCOUNTS_PAYABLE, t);

  const lines = [
    {
      account_id: inventory.id,
      debit: subtotal,
      credit: 0,
      description: `Stock received (PO ${purchaseOrder.po_number})`,
    },
  ];
  if (gst > 0) {
    const gstPaid = await resolveSystemAccount(workspaceId, SYSTEM_CODES.GST_PAID, t);
    lines.push({ account_id: gstPaid.id, debit: gst, credit: 0, description: 'GST paid' });
  }
  lines.push({
    account_id: payable.id,
    debit: 0,
    credit: total,
    description: purchaseOrder.vendor_name,
  });

  return postJournal(
    workspaceId,
    {
      source_type: 'purchase_receipt',
      source_id: receiptId,
      entry_date,
      memo: `Received PO ${purchaseOrder.po_number}`,
      basis: ctx.basis,
      created_by,
      lines,
    },
    t,
  );
}

/**
 * payrun.processed — wages accrued for a pay run (Epic 9.3).
 * Dr Wages Expense (gross) + Dr Super Expense (super);
 * Cr PAYG Withholding Payable (tax); Cr Superannuation Payable (super);
 * Cr Wages Payable (net take-home). Super is an employer cost on top of gross,
 * so it is both an expense (debit) and a liability to the fund (credit).
 */
export async function postPayrun(workspaceId, { payrun, entry_date, created_by }, t) {
  const ctx = await getBusinessContext(workspaceId, t);
  const gross = round2(payrun.total_gross);
  const tax = round2(payrun.total_tax);
  const superAmt = round2(payrun.total_super);
  const net = round2(payrun.total_net);

  const wagesExpense = await resolveSystemAccount(workspaceId, SYSTEM_CODES.WAGES_EXPENSE, t);
  const wagesPayable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.WAGES_PAYABLE, t);

  const lines = [
    {
      account_id: wagesExpense.id,
      debit: gross,
      credit: 0,
      description: `Gross wages ${payrun.payrun_number}`,
    },
    { account_id: wagesPayable.id, debit: 0, credit: net, description: 'Net wages payable' },
  ];

  if (tax > 0) {
    const paygPayable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.PAYG_PAYABLE, t);
    lines.push({ account_id: paygPayable.id, debit: 0, credit: tax, description: 'PAYG withholding' });
  }
  if (superAmt > 0) {
    const superExpense = await resolveSystemAccount(workspaceId, SYSTEM_CODES.SUPER_EXPENSE, t);
    const superPayable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.SUPER_PAYABLE, t);
    lines.push({
      account_id: superExpense.id,
      debit: superAmt,
      credit: 0,
      description: 'Superannuation expense',
    });
    lines.push({
      account_id: superPayable.id,
      debit: 0,
      credit: superAmt,
      description: 'Superannuation payable',
    });
  }

  return postJournal(
    workspaceId,
    {
      source_type: 'payrun',
      source_id: payrun.id,
      entry_date,
      memo: `Pay run ${payrun.payrun_number}`,
      basis: ctx.basis,
      created_by,
      lines,
    },
    t,
  );
}

/**
 * payrun.paid — net wages remitted to staff (Epic 9.4).
 * Dr Wages Payable (net); Cr Bank (net).
 */
export async function postPayrunPayment(workspaceId, { payrun, entry_date, created_by }, t) {
  const ctx = await getBusinessContext(workspaceId, t);
  const net = round2(payrun.total_net);

  const wagesPayable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.WAGES_PAYABLE, t);
  const bank = await resolveSystemAccount(workspaceId, SYSTEM_CODES.BANK, t);

  return postJournal(
    workspaceId,
    {
      source_type: 'payrun_payment',
      source_id: payrun.id,
      entry_date,
      memo: `Pay run ${payrun.payrun_number} paid`,
      basis: ctx.basis,
      created_by,
      lines: [
        { account_id: wagesPayable.id, debit: net, credit: 0, description: 'Net wages settled' },
        { account_id: bank.id, debit: 0, credit: net, description: 'Bank payment' },
      ],
    },
    t,
  );
}

/**
 * super.paid — a super contribution remitted to the fund (Epic 9.5).
 * Dr Superannuation Payable; Cr Bank.
 */
export async function postSuperPayment(workspaceId, { contribution, entry_date, created_by }, t) {
  const ctx = await getBusinessContext(workspaceId, t);
  const amount = round2(contribution.amount);

  const superPayable = await resolveSystemAccount(workspaceId, SYSTEM_CODES.SUPER_PAYABLE, t);
  const bank = await resolveSystemAccount(workspaceId, SYSTEM_CODES.BANK, t);

  return postJournal(
    workspaceId,
    {
      source_type: 'super_payment',
      source_id: contribution.id,
      entry_date,
      memo: 'Superannuation contribution paid',
      basis: ctx.basis,
      created_by,
      lines: [
        { account_id: superPayable.id, debit: amount, credit: 0, description: 'Super settled' },
        { account_id: bank.id, debit: 0, credit: amount, description: 'Bank payment' },
      ],
    },
    t,
  );
}

export const postingService = {
  getBusinessContext,
  postJournal,
  postSale,
  postExpense,
  postPurchaseReceipt,
  postPayrun,
  postPayrunPayment,
  postSuperPayment,
};
