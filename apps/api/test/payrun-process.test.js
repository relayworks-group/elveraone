/**
 * Process + mark-paid a pay run (Jira 9.3 / 9.4) — money code.
 *
 * Process posts DR Wages / DR Super Expense / CR PAYG Payable / CR Super
 * Payable / CR Wages Payable (net stays owed to staff); mark-paid settles
 * DR Wages Payable / CR Bank. Both must balance, advance status, and be
 * idempotent + guarded.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { StaffMember, JournalEntry } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM payrun_items');
  await db.sequelize.query('DELETE FROM payruns');
  await db.sequelize.query('DELETE FROM staff_members');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { has_staff: true });
  return { agent, ws };
}

async function accountBalance(ws, key) {
  const accounts = await ensureDefaultChart(ws.id);
  const acc = accounts.get(key);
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
  return { balanced: dr === cr };
}

const period = { period_start: '2026-06-01', period_end: '2026-06-14', payment_date: '2026-06-15' };

async function draftPayrun(agent, ws, staffRate = 78000) {
  const staff = await StaffMember.create({
    workspace_id: ws.id,
    name: 'Maya Chen',
    pay_basis: 'salary',
    pay_rate: staffRate,
    pay_frequency: 'fortnightly',
  });
  const res = await agent
    .post('/v1/payruns')
    .set(h(ws))
    .send({ ...period, lines: [{ staff_id: staff.id }] })
    .expect(201);
  return res.body.data;
}

describe('process pay run', () => {
  test('posts the balanced payroll journal; net sits in Wages Payable', async () => {
    const { agent, ws } = await setup();
    const pr = await draftPayrun(agent, ws); // gross 3000, tax 545.69, super 360, net 2454.31

    const res = await agent.post(`/v1/payruns/${pr.id}/process`).set(h(ws)).send({}).expect(200);
    expect(res.body.data.status).toBe('processed');
    expect(res.body.data.processed_at).toBeTruthy();

    expect(await accountBalance(ws, 'wages_expense')).toBe(3000); // DR gross
    expect(await accountBalance(ws, 'super_expense')).toBe(360); // DR super
    expect(await accountBalance(ws, 'payg_withholding_payable')).toBe(-545.69); // CR tax
    expect(await accountBalance(ws, 'super_payable')).toBe(-360); // CR super
    expect(await accountBalance(ws, 'wages_payable')).toBe(-2454.31); // CR net owed
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(0); // not paid yet
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('processing is idempotent and only draft can be processed', async () => {
    const { agent, ws } = await setup();
    const pr = await draftPayrun(agent, ws);
    await agent.post(`/v1/payruns/${pr.id}/process`).set(h(ws)).send({}).expect(200);
    // Already processed → 422, and no second journal.
    await agent.post(`/v1/payruns/${pr.id}/process`).set(h(ws)).send({}).expect(422);
    expect(await accountBalance(ws, 'wages_expense')).toBe(3000); // not doubled
  });
});

describe('mark pay run paid', () => {
  test('settles net wages to bank; Wages Payable nets to zero', async () => {
    const { agent, ws } = await setup();
    const pr = await draftPayrun(agent, ws);
    await agent.post(`/v1/payruns/${pr.id}/process`).set(h(ws)).send({}).expect(200);

    const res = await agent.post(`/v1/payruns/${pr.id}/mark-paid`).set(h(ws)).send({}).expect(200);
    expect(res.body.data.status).toBe('paid');
    expect(res.body.data.paid_at).toBeTruthy();

    expect(await accountBalance(ws, 'wages_payable')).toBe(0); // booked then settled
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-2454.31); // net paid out
    // Employer costs remain: wages + super expense, PAYG + super still owed.
    expect(await accountBalance(ws, 'wages_expense')).toBe(3000);
    expect(await accountBalance(ws, 'payg_withholding_payable')).toBe(-545.69);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('cannot mark paid before processing; cannot pay twice', async () => {
    const { agent, ws } = await setup();
    const pr = await draftPayrun(agent, ws);
    await agent.post(`/v1/payruns/${pr.id}/mark-paid`).set(h(ws)).send({}).expect(422); // still draft
    await agent.post(`/v1/payruns/${pr.id}/process`).set(h(ws)).send({}).expect(200);
    await agent.post(`/v1/payruns/${pr.id}/mark-paid`).set(h(ws)).send({}).expect(200);
    await agent.post(`/v1/payruns/${pr.id}/mark-paid`).set(h(ws)).send({}).expect(422); // already paid
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-2454.31); // not doubled
  });

  test('another workspace cannot process this pay run (404)', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const pr = await draftPayrun(agent, ws);
    await agentB.post(`/v1/payruns/${pr.id}/process`).set(h(wsB)).send({}).expect(404);
  });
});
