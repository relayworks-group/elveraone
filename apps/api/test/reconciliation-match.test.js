/**
 * Reconciliation match (Jira 6.8) — MONEY CODE.
 *
 * Every assertion checks the general ledger directly (sum debits/credits per
 * system account, plus a whole-ledger balance check), in the style of
 * expenses.test.js. The three resolvers behave very differently on purpose and
 * each has a distinct failure mode worth pinning:
 *
 *   account — must split GST for P&L counters and NOT for balance-sheet ones
 *   invoice — must go through the invoice payment path, not post its own journal
 *   expense — must never double-post; GST is claimed exactly once, at recording
 */
import { db } from '../src/db/models/index.js';
import { generateId } from '../src/lib/ids.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { JournalEntry, Journal, Account, BankAccount, ImportedTransaction, Invoice } = db;

beforeEach(resetDb);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function accountBalance(ws, systemKey) {
  const chart = await ensureDefaultChart(ws.id);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: ws.id, account_id: chart.get(systemKey).id },
    raw: true,
  });
  return round2(entries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0));
}

async function ledgerBalances(ws) {
  const entries = await JournalEntry.findAll({ where: { workspace_id: ws.id }, raw: true });
  const dr = round2(entries.reduce((s, e) => s + Number(e.debit), 0));
  const cr = round2(entries.reduce((s, e) => s + Number(e.credit), 0));
  return { dr, cr, balanced: dr === cr };
}

async function setup(overrides = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { is_gst_registered: true, ...overrides });
  const chart = await ensureDefaultChart(ws.id);
  const feed = await BankAccount.create({
    workspace_id: ws.id,
    chart_account_id: chart.get('cash_at_bank').id,
    name: 'Everyday',
  });
  return { agent, ws, chart, feed };
}

async function seedTxn(ws, feed, overrides = {}) {
  return ImportedTransaction.create({
    id: generateId(),
    workspace_id: ws.id,
    bank_account_id: feed.id,
    external_id: `ext-${Math.abs(overrides.amount ?? 1)}-${Date.now()}${Math.random()}`,
    date: '2026-08-01',
    description: 'OFFICEWORKS 1234',
    amount: -110,
    status: 'unmatched',
    ...overrides,
  });
}

function match(agent, ws, body) {
  return agent.post('/v1/reconciliation/match').set(h(ws)).send(body);
}

describe('reference_type = account', () => {
  test('money out to an expense account splits the embedded GST', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: -110 });

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    }).expect(200);

    expect(res.body.data.status).toBe('matched');
    expect(res.body.data.matched_journal_id).toBeTruthy();

    // 110 inclusive → 100 ex-GST + 10 input credit.
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100);
    expect(await accountBalance(ws, 'gst_paid')).toBe(10);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-110);
    expect((await ledgerBalances(ws)).balanced).toBe(true);

    const journal = await Journal.findByPk(res.body.data.matched_journal_id);
    expect(journal.source_type).toBe('bank_reconciliation');
    expect(journal.source_id).toBe(txn.id);
  });

  test('money in to an income account credits sales and GST collected', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: 110, description: 'CUSTOMER DEPOSIT' });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('sales_income').id,
    }).expect(200);

    expect(await accountBalance(ws, 'sales_income')).toBe(-100); // credit
    expect(await accountBalance(ws, 'gst_collected')).toBe(-10);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(110);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('gst_treatment=free posts the gross with no split', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: -110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
      gst_treatment: 'free',
    }).expect(200);

    expect(await accountBalance(ws, 'operating_expenses')).toBe(110);
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('a workspace that is not GST-registered never splits', async () => {
    const { agent, ws, chart, feed } = await setup({ is_gst_registered: false });
    const txn = await seedTxn(ws, feed, { amount: -110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    }).expect(200);

    expect(await accountBalance(ws, 'operating_expenses')).toBe(110);
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
  });

  test('a balance-sheet counter never splits GST — a transfer carries none', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: -110, description: 'LOAN REPAYMENT' });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      // A liability, not a P&L line.
      reference_id: chart.get('accounts_payable').id,
    }).expect(200);

    expect(await accountBalance(ws, 'accounts_payable')).toBe(110); // debit, settling it
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('refuses to match a transaction against its own bank account', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed);

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('cash_at_bank').id,
    }).expect(422);
    expect(res.body.error.message).toMatch(/own bank account/i);
    expect(await Journal.count({ where: { workspace_id: ws.id } })).toBe(0);
  });

  test('refuses a zero-amount transaction with a 422, not a 500', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: 0 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    }).expect(422);
  });

  test('refuses an inactive counter account', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed);
    await Account.update({ is_active: false }, { where: { id: chart.get('operating_expenses').id } });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    }).expect(422);
  });

  test('replaying a match is a 409 and posts no second journal', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed);
    const body = {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    };

    await match(agent, ws, body).expect(200);
    await match(agent, ws, body).expect(409);

    expect(
      await Journal.count({
        where: { workspace_id: ws.id, source_type: 'bank_reconciliation', source_id: txn.id },
      }),
    ).toBe(1);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });
});

describe('reference_type = invoice', () => {
  async function approvedInvoice(agent, ws, total = 110) {
    const created = await agent
      .post('/v1/invoices')
      .set(h(ws))
      .send({
        customer_name: 'Acme Pty Ltd',
        customer_email: 'ap@acme.test',
        issue_date: '2026-07-20',
        // `rate` is GST-inclusive here, so a 110 invoice is 100 + 10 GST.
        items: [{ description: 'Consulting', quantity: 1, rate: total, gst_mode: 'inclusive' }],
      })
      .expect(201);
    await agent.post(`/v1/invoices/${created.body.data.id}/approve`).set(h(ws)).send({}).expect(200);
    return created.body.data;
  }

  test('a receipt settles the invoice through the invoice payment path', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: 110, description: 'ACME PAYMENT' });

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(200);

    const after = await Invoice.findByPk(invoice.id);
    expect(after.status).toBe('paid');
    expect(Number(after.paid_amount)).toBe(110);

    // The journal is the invoice payment's, not one this module invented.
    const journal = await Journal.findByPk(res.body.data.matched_journal_id);
    expect(journal.source_type).toBe('invoice_payment');
    expect(await Journal.count({ where: { workspace_id: ws.id, source_type: 'bank_reconciliation' } })).toBe(
      0,
    );

    // Accrual: AR was raised at approve and is now cleared.
    expect(await accountBalance(ws, 'accounts_receivable')).toBe(0);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(110);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('the payment lands on the feed’s chart account, not the bank_accounts row', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: 110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(200);

    const payment = await db.InvoicePayment.findOne({ where: { invoice_id: invoice.id } });
    expect(payment.bank_account_id).toBe(feed.chart_account_id);
  });

  test('a short receipt leaves the invoice partial', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: 50 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(200);

    const after = await Invoice.findByPk(invoice.id);
    expect(after.status).toBe('partial');
    expect(await accountBalance(ws, 'accounts_receivable')).toBe(60);
  });

  test('an overpayment is refused', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: 200 });

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(422);
    expect(res.body.error.message).toMatch(/exceeds the invoice balance/i);
  });

  test('a money-out line cannot pay an invoice', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: -110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(422);
  });

  test('unmatching an invoice match is refused rather than half-reversed', async () => {
    const { agent, ws, feed } = await setup();
    const invoice = await approvedInvoice(agent, ws, 110);
    const txn = await seedTxn(ws, feed, { amount: 110 });
    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'invoice',
      reference_id: invoice.id,
    }).expect(200);

    const res = await agent
      .post('/v1/reconciliation/unmatch')
      .set(h(ws))
      .send({ imported_transaction_id: txn.id })
      .expect(422);
    expect(res.body.error.message).toMatch(/reverse the invoice payment/i);

    // Still paid — nothing was partially undone.
    expect((await Invoice.findByPk(invoice.id)).status).toBe('paid');
  });
});

describe('reference_type = expense', () => {
  async function expense(agent, ws, body = {}) {
    const res = await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ payee: 'Officeworks', date: '2026-08-01', total: 110, ...body })
      .expect(201);
    return res.body.data;
  }

  test('C2: an expense already funded from this account is linked, not re-posted', async () => {
    const { agent, ws, feed } = await setup();
    const exp = await expense(agent, ws); // defaults to cash_at_bank = feed's account
    const journalsBefore = await Journal.count({ where: { workspace_id: ws.id } });
    const txn = await seedTxn(ws, feed, { amount: -110 });

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'expense',
      reference_id: exp.id,
    }).expect(200);

    // The critical assertion: no new journal at all.
    expect(await Journal.count({ where: { workspace_id: ws.id } })).toBe(journalsBefore);
    expect(await Journal.count({ where: { workspace_id: ws.id, source_type: 'bank_reconciliation' } })).toBe(
      0,
    );

    // It points at the expense's own journal so the UI can still deep-link.
    const journal = await Journal.findByPk(res.body.data.matched_journal_id);
    expect(journal.source_type).toBe('expense');
    expect(journal.source_id).toBe(exp.id);

    // GST claimed exactly once, at recording.
    expect(await accountBalance(ws, 'gst_paid')).toBe(10);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('C3: an expense funded from a different account is re-pointed, keeping one journal', async () => {
    const { agent, ws, feed } = await setup();
    const exp = await expense(agent, ws);

    // The money actually left a second bank account.
    const westpac = await Account.create({
      workspace_id: ws.id,
      code: '1101',
      name: 'Westpac Everyday',
      type: 'asset',
      is_active: true,
    });
    const otherFeed = await BankAccount.create({
      workspace_id: ws.id,
      chart_account_id: westpac.id,
      name: 'Westpac',
    });
    const txn = await seedTxn(ws, otherFeed, { amount: -110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'expense',
      reference_id: exp.id,
    }).expect(200);

    // Still exactly one expense journal — re-derived, not duplicated.
    expect(
      await Journal.count({ where: { workspace_id: ws.id, source_type: 'expense', source_id: exp.id } }),
    ).toBe(1);
    expect(await Journal.count({ where: { workspace_id: ws.id, source_type: 'bank_reconciliation' } })).toBe(
      0,
    );

    // The credit moved to the real bank account; the P&L side is untouched.
    const westpacEntries = await JournalEntry.findAll({
      where: { workspace_id: ws.id, account_id: westpac.id },
      raw: true,
    });
    expect(round2(westpacEntries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0))).toBe(-110);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(0);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100);
    expect(await accountBalance(ws, 'gst_paid')).toBe(10);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
    void feed;
  });

  test('C1: an unpaid bill settles the payable without re-claiming GST', async () => {
    const { agent, ws, chart, feed } = await setup();
    const exp = await expense(agent, ws, {
      paid_from_account_id: chart.get('accounts_payable').id,
    });
    // Recognition: DR expense 100 / DR GST 10 / CR AP 110.
    expect(await accountBalance(ws, 'accounts_payable')).toBe(-110);

    const txn = await seedTxn(ws, feed, { amount: -110 });
    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'expense',
      reference_id: exp.id,
    }).expect(200);

    const journal = await Journal.findByPk(res.body.data.matched_journal_id);
    expect(journal.source_type).toBe('bank_reconciliation');

    // AP cleared, bank credited, and GST NOT claimed a second time.
    expect(await accountBalance(ws, 'accounts_payable')).toBe(0);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-110);
    expect(await accountBalance(ws, 'gst_paid')).toBe(10);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('an amount that does not equal the expense total is refused', async () => {
    const { agent, ws, feed } = await setup();
    const exp = await expense(agent, ws);
    const txn = await seedTxn(ws, feed, { amount: -95 });

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'expense',
      reference_id: exp.id,
    }).expect(422);
    expect(res.body.error.message).toMatch(/does not match the expense total/i);
  });

  test('a money-in line cannot be matched to an expense', async () => {
    const { agent, ws, feed } = await setup();
    const exp = await expense(agent, ws);
    const txn = await seedTxn(ws, feed, { amount: 110 });

    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'expense',
      reference_id: exp.id,
    }).expect(422);
  });
});

describe('reference_type = order', () => {
  test('is reserved but rejected', async () => {
    const { agent, ws, feed } = await setup();
    const txn = await seedTxn(ws, feed);

    const res = await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'order',
      reference_id: generateId(),
    }).expect(422);
    expect(res.body.error.message).toMatch(/not supported yet/i);
  });
});

describe('unmatch', () => {
  test('deletes the reconciliation journal and returns the line to the feed', async () => {
    const { agent, ws, chart, feed } = await setup();
    const txn = await seedTxn(ws, feed, { amount: -110 });
    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('operating_expenses').id,
    }).expect(200);

    const res = await agent
      .post('/v1/reconciliation/unmatch')
      .set(h(ws))
      .send({ imported_transaction_id: txn.id })
      .expect(200);

    expect(res.body.data.status).toBe('unmatched');
    expect(res.body.data.matched_journal_id).toBeNull();
    expect(await Journal.count({ where: { workspace_id: ws.id } })).toBe(0);
    expect(await JournalEntry.count({ where: { workspace_id: ws.id } })).toBe(0);

    // And it can be re-matched to the right account afterwards.
    await match(agent, ws, {
      imported_transaction_id: txn.id,
      reference_type: 'account',
      reference_id: chart.get('cogs').id,
    }).expect(200);
    expect(await accountBalance(ws, 'cogs')).toBe(100);
  });

  test('refuses a line that is not reconciled', async () => {
    const { agent, ws, feed } = await setup();
    const txn = await seedTxn(ws, feed);
    await agent
      .post('/v1/reconciliation/unmatch')
      .set(h(ws))
      .send({ imported_transaction_id: txn.id })
      .expect(409);
  });
});
