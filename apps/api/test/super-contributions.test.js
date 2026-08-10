/**
 * Super contributions (Jira 9.5). A contribution records super owed to a fund;
 * marking it paid settles it from Super Payable to Bank (DR Super Payable / CR
 * Cash at Bank), balanced and idempotent + tenancy.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { JournalEntry } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM super_contributions');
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

const base = { fund_name: 'AustralianSuper', quarter: '2026-Q2', amount: 2400, due_date: '2026-07-28' };

describe('super contributions', () => {
  test('create is accrued, no journal until paid', async () => {
    const { agent, ws } = await setup();
    const res = await agent.post('/v1/super-contributions').set(h(ws)).send(base).expect(201);
    expect(res.body.data.status).toBe('accrued');
    expect(res.body.data.amount).toBe(2400);
    expect(await JournalEntry.count({ where: { workspace_id: ws.id } })).toBe(0);
  });

  test('mark-paid settles Super Payable → Bank (balanced), idempotent', async () => {
    const { agent, ws } = await setup();
    const created = await agent.post('/v1/super-contributions').set(h(ws)).send(base).expect(201);

    const paid = await agent
      .post(`/v1/super-contributions/${created.body.data.id}/mark-paid`)
      .set(h(ws))
      .send({ paid_date: '2026-07-20' })
      .expect(200);
    expect(paid.body.data.status).toBe('paid');
    expect(paid.body.data.paid_date).toBe('2026-07-20');

    expect(await accountBalance(ws, 'super_payable')).toBe(2400); // DR clears the credit balance
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-2400); // CR bank
    expect((await ledgerBalances(ws)).balanced).toBe(true);

    // Paying again is rejected; no second journal.
    await agent
      .post(`/v1/super-contributions/${created.body.data.id}/mark-paid`)
      .set(h(ws))
      .send({})
      .expect(422);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(-2400);
  });

  test('list filters by status; workspace-isolated', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const a = await agent.post('/v1/super-contributions').set(h(ws)).send(base).expect(201);
    await agent
      .post('/v1/super-contributions')
      .set(h(ws))
      .send({ ...base, fund_name: 'Hostplus' })
      .expect(201);
    await agent.post(`/v1/super-contributions/${a.body.data.id}/mark-paid`).set(h(ws)).send({}).expect(200);

    const accrued = await agent.get('/v1/super-contributions?status=accrued').set(h(ws)).expect(200);
    expect(accrued.body.data).toHaveLength(1);
    const paid = await agent.get('/v1/super-contributions?status=paid').set(h(ws)).expect(200);
    expect(paid.body.data).toHaveLength(1);

    const listB = await agentB.get('/v1/super-contributions').set(h(wsB)).expect(200);
    expect(listB.body.data).toHaveLength(0);
    await agentB.post(`/v1/super-contributions/${a.body.data.id}/mark-paid`).set(h(wsB)).send({}).expect(404);
  });
});
