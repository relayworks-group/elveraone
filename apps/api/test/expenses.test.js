/**
 * Expense CRUD + posting (Jira 8.3) — money code.
 *
 * Recording an expense must book DR expense / DR GST-paid / CR funding, with
 * the GST backed out of the inclusive total (and skipped for gst-free or a
 * non-registered workspace). Editing a financial field re-derives the journal;
 * deleting the expense reverses it. All balances checked directly.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { JournalEntry, Journal, Account } = db;

beforeEach(resetDb);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

async function accountBalance(ws, systemKey) {
  const accounts = await ensureDefaultChart(ws.id);
  const acc = accounts.get(systemKey);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: ws.id, account_id: acc.id },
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
  const ws = await createWorkspace(agent, overrides);
  return { agent, ws };
}

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

const base = { payee: 'Officeworks', date: '2026-06-11', total: 110.0 };

describe('expense create + posting', () => {
  test('books DR Operating Expenses + GST Paid / CR Cash at Bank; balances', async () => {
    const { agent, ws } = await setup();
    const res = await agent.post('/v1/expenses').set(h(ws)).send(base).expect(201);
    expect(res.body.data.total).toBe(110);

    // 110 incl → ex 100, GST 10.
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100); // debit
    expect(await accountBalance(ws, 'gst_paid')).toBe(10); // debit (input credit)
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-110); // credit
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('gst_free expense carries no GST', async () => {
    const { agent, ws } = await setup();
    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ ...base, total: 50, gst_free: true })
      .expect(201);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(50);
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-50);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('non-registered workspace charges no GST', async () => {
    const { agent, ws } = await setup({ is_gst_registered: false });
    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ ...base, total: 80 })
      .expect(201);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(80);
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('a chosen expense account + Accounts Payable funding (a bill)', async () => {
    const { agent, ws } = await setup();
    const chart = await ensureDefaultChart(ws.id);
    const wages = chart.get('wages_expense');
    const ap = chart.get('accounts_payable'); // liability funding = unpaid bill

    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ ...base, total: 220, account_id: wages.id, paid_from_account_id: ap.id })
      .expect(201);
    expect(await accountBalance(ws, 'wages_expense')).toBe(200);
    expect(await accountBalance(ws, 'gst_paid')).toBe(20);
    expect(await accountBalance(ws, 'accounts_payable')).toBe(-220); // owed
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(0); // not paid yet
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('rejects an account from another workspace (422)', async () => {
    const { agent, ws } = await setup();
    const { ws: wsB } = await setup();
    const chartB = await ensureDefaultChart(wsB.id);
    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ ...base, account_id: chartB.get('operating_expenses').id })
      .expect(422);
  });
});

describe('expense update', () => {
  test('editing the total re-derives the journal', async () => {
    const { agent, ws } = await setup();
    const created = await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ ...base, total: 110 })
      .expect(201);
    expect(await accountBalance(ws, 'operating_expenses')).toBe(100);

    await agent.patch(`/v1/expenses/${created.body.data.id}`).set(h(ws)).send({ total: 220 }).expect(200);
    // Old journal dropped, new one posted from the updated amount.
    expect(await accountBalance(ws, 'operating_expenses')).toBe(200);
    expect(await accountBalance(ws, 'gst_paid')).toBe(20);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-220);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
    // Exactly one expense journal remains.
    expect(await Journal.count({ where: { workspace_id: ws.id, source_type: 'expense' } })).toBe(1);
  });

  test('editing only the payee leaves the journal untouched', async () => {
    const { agent, ws } = await setup();
    const created = await agent.post('/v1/expenses').set(h(ws)).send(base).expect(201);
    const before = await JournalEntry.findAll({ where: { workspace_id: ws.id }, raw: true });
    await agent
      .patch(`/v1/expenses/${created.body.data.id}`)
      .set(h(ws))
      .send({ payee: 'Officeworks Pty Ltd' })
      .expect(200);
    const after = await JournalEntry.findAll({ where: { workspace_id: ws.id }, raw: true });
    expect(after.map((e) => e.id).sort()).toEqual(before.map((e) => e.id).sort());
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });
});

describe('expense delete + list', () => {
  test('delete reverses the journal and soft-deletes the expense', async () => {
    const { agent, ws } = await setup();
    const created = await agent.post('/v1/expenses').set(h(ws)).send(base).expect(201);
    await agent.delete(`/v1/expenses/${created.body.data.id}`).set(h(ws)).expect(200);

    expect(await JournalEntry.count({ where: { workspace_id: ws.id } })).toBe(0);
    expect(await Journal.count({ where: { workspace_id: ws.id, source_type: 'expense' } })).toBe(0);
    await agent.get(`/v1/expenses/${created.body.data.id}`).set(h(ws)).expect(404);
  });

  test('list filters by date range and payee; is workspace-isolated', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ payee: 'Adobe', date: '2026-06-01', total: 30 })
      .expect(201);
    await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({ payee: 'AGL Energy', date: '2026-06-20', total: 90 })
      .expect(201);
    await agentB
      .post('/v1/expenses')
      .set(h(wsB))
      .send({ payee: 'Other WS', date: '2026-06-10', total: 10 })
      .expect(201);

    const all = await agent.get('/v1/expenses').set(h(ws)).expect(200);
    expect(all.body.data).toHaveLength(2);

    const ranged = await agent.get('/v1/expenses?from=2026-06-15&to=2026-06-30').set(h(ws)).expect(200);
    expect(ranged.body.data).toHaveLength(1);
    expect(ranged.body.data[0].payee).toBe('AGL Energy');

    const byPayee = await agent.get('/v1/expenses?q=Adobe').set(h(ws)).expect(200);
    expect(byPayee.body.data).toHaveLength(1);

    // Workspace B only sees its own.
    const bList = await agentB.get('/v1/expenses').set(h(wsB)).expect(200);
    expect(bList.body.data).toHaveLength(1);
    expect(bList.body.data[0].payee).toBe('Other WS');
  });

  test('stores receipt attachments', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/expenses')
      .set(h(ws))
      .send({
        ...base,
        attachments: [
          {
            key: 'ws/x/receipts/r.pdf',
            name: 'receipt.pdf',
            type: 'application/pdf',
            size: 1024,
            url: 'https://cdn.example.com/r.pdf',
          },
        ],
      })
      .expect(201);
    expect(res.body.data.attachments).toHaveLength(1);
    expect(res.body.data.attachments[0].name).toBe('receipt.pdf');
  });
});

// Guard: the workspaces created above must actually have a chart to resolve.
test('sanity — chart resolves accounts used by the suite', async () => {
  const { ws } = await setup();
  const chart = await ensureDefaultChart(ws.id);
  for (const k of [
    'operating_expenses',
    'gst_paid',
    'cash_at_bank',
    'accounts_receivable',
    'wages_expense',
  ]) {
    expect(chart.get(k)).toBeTruthy();
  }
  expect(await Account.count({ where: { workspace_id: ws.id } })).toBeGreaterThan(0);
});
