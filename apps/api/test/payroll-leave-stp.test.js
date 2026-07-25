/**
 * Payroll leave accrual, YTD figures, and STP lodgement lifecycle
 * (Jira 9.x follow-up). Processing a pay run accrues leave and moves STP to
 * 'pending'; finalising (or an explicit lodge) marks STP 'lodged'. YTD is
 * derived from processed/paid pay-run items in the current financial year.
 */
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

async function resetAll() {
  await db.sequelize.query('DELETE FROM payrun_items');
  await db.sequelize.query('DELETE FROM payruns');
  await db.sequelize.query('DELETE FROM staff_members');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;
const h = (ws) => ({ 'X-Workspace-Id': ws.id });
// Use "today" so the pay run's payment date always sits in the current FY.
const TODAY = new Date().toISOString().slice(0, 10);

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { has_staff: true });
  return { agent, ws };
}

async function addStaff(agent, ws, overrides = {}) {
  const res = await agent
    .post('/v1/staff')
    .set(h(ws))
    .send({
      name: 'Maya Chen',
      pay_basis: 'salary',
      pay_rate: 78000,
      standard_hours: 76,
      pay_frequency: 'fortnightly',
      super_fund_name: 'AustralianSuper',
      ...overrides,
    })
    .expect(201);
  return res.body.data;
}

async function runFor(agent, ws, staffId) {
  const res = await agent
    .post('/v1/payruns')
    .set(h(ws))
    .send({
      period_start: TODAY,
      period_end: TODAY,
      payment_date: TODAY,
      lines: [{ staff_id: staffId }],
    })
    .expect(201);
  return res.body.data;
}

describe('leave accrual', () => {
  test('new staff start at zero; processing a run accrues annual + sick leave', async () => {
    const { agent, ws } = await setup();
    const staff = await addStaff(agent, ws);
    expect(staff.annual_leave_balance).toBe(0);
    expect(staff.sick_leave_balance).toBe(0);

    const run = await runFor(agent, ws, staff.id);
    await agent.post(`/v1/payruns/${run.id}/process`).set(h(ws)).send({}).expect(200);

    // 76 ordinary hours → annual 76×4/52, sick 76×2/52.
    const after = await agent.get(`/v1/staff/${staff.id}`).set(h(ws)).expect(200);
    expect(after.body.data.annual_leave_balance).toBe(round2((76 * 4) / 52)); // 5.85
    expect(after.body.data.sick_leave_balance).toBe(round2((76 * 2) / 52)); // 2.92
  });

  test('accrual is cumulative across pay runs', async () => {
    const { agent, ws } = await setup();
    const staff = await addStaff(agent, ws);
    for (let i = 0; i < 2; i++) {
      const run = await runFor(agent, ws, staff.id);
      await agent.post(`/v1/payruns/${run.id}/process`).set(h(ws)).send({}).expect(200);
    }
    const after = await agent.get(`/v1/staff/${staff.id}`).set(h(ws)).expect(200);
    expect(after.body.data.annual_leave_balance).toBe(round2((76 * 4) / 52) * 2);
  });
});

describe('year-to-date', () => {
  test('YTD sums processed pay-run items for the employee', async () => {
    const { agent, ws } = await setup();
    const staff = await addStaff(agent, ws);

    const before = await agent.get(`/v1/staff/${staff.id}`).set(h(ws)).expect(200);
    expect(before.body.data.ytd).toEqual(expect.objectContaining({ gross: 0, tax: 0, super: 0, net: 0 }));

    const run = await runFor(agent, ws, staff.id);
    await agent.post(`/v1/payruns/${run.id}/process`).set(h(ws)).send({}).expect(200);

    const after = await agent.get(`/v1/staff/${staff.id}`).set(h(ws)).expect(200);
    // Fortnightly 78k → gross 3000, tax 545.69, super 360, net 2454.31.
    expect(after.body.data.ytd.gross).toBe(3000);
    expect(after.body.data.ytd.tax).toBe(545.69);
    expect(after.body.data.ytd.super).toBe(360);
    expect(after.body.data.ytd.net).toBe(2454.31);
  });
});

describe('STP lodgement lifecycle', () => {
  test('draft → pending on process → lodged on explicit lodge; re-lodge rejected', async () => {
    const { agent, ws } = await setup();
    const staff = await addStaff(agent, ws);
    const run = await runFor(agent, ws, staff.id);
    expect(run.stp_status).toBe('not_lodged');

    const processed = await agent.post(`/v1/payruns/${run.id}/process`).set(h(ws)).send({}).expect(200);
    expect(processed.body.data.stp_status).toBe('pending');

    const lodged = await agent.post(`/v1/payruns/${run.id}/lodge-stp`).set(h(ws)).send({}).expect(200);
    expect(lodged.body.data.stp_status).toBe('lodged');
    expect(lodged.body.data.stp_lodged_at).toBeTruthy();

    await agent.post(`/v1/payruns/${run.id}/lodge-stp`).set(h(ws)).send({}).expect(422);
  });

  test('lodging a draft is rejected; marking paid auto-lodges', async () => {
    const { agent, ws } = await setup();
    const staff = await addStaff(agent, ws);
    const run = await runFor(agent, ws, staff.id);

    await agent.post(`/v1/payruns/${run.id}/lodge-stp`).set(h(ws)).send({}).expect(422);

    await agent.post(`/v1/payruns/${run.id}/process`).set(h(ws)).send({}).expect(200);
    const paid = await agent.post(`/v1/payruns/${run.id}/mark-paid`).set(h(ws)).send({}).expect(200);
    expect(paid.body.data.status).toBe('paid');
    expect(paid.body.data.stp_status).toBe('lodged');
  });
});
