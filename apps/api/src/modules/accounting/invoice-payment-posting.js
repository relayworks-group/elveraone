import { UniqueConstraintError } from 'sequelize';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { logger } from '../../lib/logger.js';
import { ensureDefaultChart } from './chart.js';

const { Journal, JournalEntry, BusinessSettings, Account } = db;

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

/**
 * Post the journal for a payment received against an invoice.
 *
 * Accrual basis (assumes AR was booked at invoice issue):
 *   DR  Bank (selected bank_account_id)   payment amount
 *   CR  Accounts Receivable               payment amount
 *
 * Cash basis (recognise income at payment time):
 *   DR  Bank                              payment amount (inclusive)
 *   CR  Sales Income                      ex-GST share of the payment
 *   CR  GST Collected                     embedded GST (10% inclusive)
 *
 * The cash-basis split is proportional to the invoice's GST mix
 * (gst_total / total) so partial payments split the same way the full
 * invoice would.
 *
 * Idempotency: the journals UNIQUE index on (workspace_id, source_type,
 * source_id) raises UniqueConstraintError on replay — we catch and
 * surface `{ replayed: true }`.
 *
 * Must run inside the caller's Sequelize transaction so the post is
 * atomic with the InvoicePayment + Invoice mutation.
 */
/**
 * Post the journal that recognises an invoice as a receivable when it's issued
 * (leaves draft). This is the entry `postInvoicePayment` assumes already exists
 * on accrual basis; without it, paying an invoice credits AR with nothing on
 * the debit side → a negative Accounts Receivable and unrecognised revenue.
 *
 * Accrual basis (the default):
 *   DR  Accounts Receivable   invoice total (GST-inclusive)
 *   CR  Sales Income          ex-GST
 *   CR  GST Collected         embedded GST (when GST-registered)
 *
 * Cash basis: skipped — income is recognised at payment time instead.
 *
 * Idempotent via the journals UNIQUE (workspace_id, source_type='invoice',
 * source_id). Safe to call at every issue transition (approve/send) and again
 * defensively at payment time. Must run inside the caller's transaction.
 */
export async function postInvoiceSale(invoice, { transaction } = {}) {
  const workspaceId = invoice.workspace_id;
  const total = round2(Number(invoice.total || 0));
  if (total <= 0) return { skipped: true };

  const settings = await BusinessSettings.findOne({
    where: { workspace_id: workspaceId },
    transaction,
  });
  const basis = settings?.accounting_basis === 'cash' ? 'cash' : 'accrual';
  if (basis === 'cash') return { skipped: true };
  const gstRegistered = !!settings?.is_gst_registered;

  const accounts = await ensureDefaultChart(workspaceId, { transaction });
  const must = (k) => {
    const acc = accounts.get(k);
    if (!acc) {
      const err = new Error(`Missing system account: ${k}`);
      err.code = 'system_account_missing';
      throw err;
    }
    return acc;
  };
  const ar = must('accounts_receivable');
  const salesIncome = must('sales_income');
  const gstCollected = must('gst_collected');

  const gst = gstRegistered ? round2(Number(invoice.gst_total || 0)) : 0;
  const sales = round2(total - gst);

  let journal;
  try {
    journal = await Journal.create(
      {
        workspace_id: workspaceId,
        date: invoice.issue_date || new Date(),
        memo: `Invoice ${invoice.invoice_number || invoice.id}`,
        source_type: 'invoice',
        source_id: invoice.id,
        posted_by_user_id: null,
      },
      { transaction },
    );
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      const existing = await Journal.findOne({
        where: { workspace_id: workspaceId, source_type: 'invoice', source_id: invoice.id },
        transaction,
      });
      return { journal: existing, replayed: true };
    }
    throw err;
  }

  const lines = [
    { account_id: ar.id, debit: total, description: `Receivable ${invoice.invoice_number || invoice.id}` },
  ];
  if (sales > 0) lines.push({ account_id: salesIncome.id, credit: sales, description: 'Sales' });
  if (gst > 0) lines.push({ account_id: gstCollected.id, credit: gst, description: 'GST 10%' });

  const debitSum = round2(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const creditSum = round2(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (debitSum !== creditSum) {
    const err = new Error(
      `postInvoiceSale: journal does not balance for invoice ${invoice.id} (DR ${debitSum} vs CR ${creditSum})`,
    );
    err.code = 'journal_unbalanced';
    throw err;
  }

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

  logger.info({ workspaceId, invoiceId: invoice.id, total, journalId: journal.id }, 'invoice sale posted');
  return { journal, replayed: false };
}

export async function postInvoicePayment(payment, invoice, { transaction } = {}) {
  const workspaceId = payment.workspace_id;
  const amount = round2(Number(payment.amount));
  if (amount <= 0) {
    const err = new Error('postInvoicePayment: amount must be positive');
    err.code = 'invalid_amount';
    throw err;
  }

  const accounts = await ensureDefaultChart(workspaceId, { transaction });
  const must = (k) => {
    const acc = accounts.get(k);
    if (!acc) {
      const err = new Error(`Missing system account: ${k}`);
      err.code = 'system_account_missing';
      throw err;
    }
    return acc;
  };
  const ar = must('accounts_receivable');
  const salesIncome = must('sales_income');
  const gstCollected = must('gst_collected');

  // Validate the picked bank account belongs to this workspace + is an
  // asset — guards against a stale id from another chart row.
  const bank = await Account.findOne({
    where: { id: payment.bank_account_id, workspace_id: workspaceId },
    transaction,
  });
  if (!bank) {
    const err = new Error('postInvoicePayment: bank_account_id not found in chart');
    err.code = 'bank_account_not_found';
    throw err;
  }
  if (bank.type !== 'asset') {
    const err = new Error(`postInvoicePayment: bank account ${bank.code} is not an asset (got ${bank.type})`);
    err.code = 'bank_account_wrong_type';
    throw err;
  }

  const settings = await BusinessSettings.findOne({
    where: { workspace_id: workspaceId },
    transaction,
  });
  const basis = settings?.accounting_basis === 'cash' ? 'cash' : 'accrual';
  const gstRegistered = !!settings?.is_gst_registered;

  let journal;
  try {
    journal = await Journal.create(
      {
        workspace_id: workspaceId,
        date: payment.payment_date,
        memo: `Payment — Invoice ${invoice.invoice_number || invoice.id}`,
        source_type: 'invoice_payment',
        source_id: payment.id,
        posted_by_user_id: payment.recorded_by_user_id || null,
      },
      { transaction },
    );
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      const existing = await Journal.findOne({
        where: {
          workspace_id: workspaceId,
          source_type: 'invoice_payment',
          source_id: payment.id,
        },
        transaction,
      });
      return { journal: existing, replayed: true };
    }
    throw err;
  }

  const lines = [];
  // Bank DR is the same on either basis.
  lines.push({
    account_id: bank.id,
    debit: amount,
    description: `Payment for ${invoice.invoice_number || invoice.id}`,
  });

  if (basis === 'cash') {
    const invTotal = round2(Number(invoice.total || 0));
    const invGst = round2(Number(invoice.gst_total || 0));
    const gstRatio = invTotal > 0 && gstRegistered ? invGst / invTotal : 0;
    const gstPart = round2(amount * gstRatio);
    const exGstPart = round2(amount - gstPart);
    if (exGstPart > 0) {
      lines.push({
        account_id: salesIncome.id,
        credit: exGstPart,
        description: 'Sales (cash basis)',
      });
    }
    if (gstPart > 0) {
      lines.push({
        account_id: gstCollected.id,
        credit: gstPart,
        description: 'GST 10% (cash basis)',
      });
    }
  } else {
    lines.push({
      account_id: ar.id,
      credit: amount,
      description: `Settle ${invoice.invoice_number || invoice.id}`,
    });
  }

  // Balance check before insert.
  const debitSum = round2(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const creditSum = round2(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (debitSum !== creditSum) {
    const err = new Error(
      `postInvoicePayment: journal does not balance for payment ${payment.id} (DR ${debitSum} vs CR ${creditSum})`,
    );
    err.code = 'journal_unbalanced';
    throw err;
  }

  // bulkCreate skips the model's beforeCreate hook — mint ids in the
  // map so MySQL doesn't reject NOT NULL `id`.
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

  logger.info(
    {
      workspaceId,
      invoiceId: invoice.id,
      paymentId: payment.id,
      basis,
      amount,
      journalId: journal.id,
    },
    'invoice payment posted',
  );

  return { journal, replayed: false };
}
