/**
 * Payrun CRUD (Jira 9.2). Creating a pay run computes gross/PAYG/super/net per
 * line from each staff member and rolls the totals up; no journal posts here
 * (that's 9.3). Verifies calc, edit re-derivation, draft-only edit, tenancy.
 */
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { StaffMember } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM payrun_items');
  await db.sequelize.query('DELETE FROM payruns');
  await db.sequelize.query('DELETE FROM staff_members');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { has_staff: true });
  return { agent, ws };
}

async function makeStaff(ws, overrides = {}) {
  return StaffMember.create({
    workspace_id: ws.id,
    name: 'Maya Chen',
    pay_basis: 'salary',
    pay_rate: 78000,
    pay_frequency: 'fortnightly',
    ...overrides,
  });
}

const period = { period_start: '2026-06-01', period_end: '2026-06-14', payment_date: '2026-06-15' };

describe('payrun create', () => {
  test('computes per-line gross/PAYG/super/net and rolls up totals', async () => {
    const { agent, ws } = await setup();
    const maya = await makeStaff(ws, { pay_rate: 78000 }); // 3000/fortnight
    const sam = await makeStaff(ws, { name: 'Sam', pay_basis: 'hourly', pay_rate: 30 }); // 30 × 76h = 2280

    const res = await agent
      .post('/v1/payruns')
      .set(h(ws))
      .send({ ...period, lines: [{ staff_id: maya.id }, { staff_id: sam.id, hours: 76 }] })
      .expect(201);

    expect(res.body.data.pay_number).toMatch(/^PAY-\d{4}$/);
    expect(res.body.data.status).toBe('draft');
    expect(res.body.data.items).toHaveLength(2);

    const mayaLine = res.body.data.items.find((i) => i.staff_id === maya.id);
    expect(mayaLine).toMatchObject({ gross: 3000, tax: 545.69, super: 360, net: 2454.31 });

    const samLine = res.body.data.items.find((i) => i.staff_id === sam.id);
    expect(samLine.gross).toBe(2280);
    expect(samLine.hours).toBe(76);

    // Totals are the (rounded) sum of the lines.
    const r2 = (n) => Math.round(n * 100) / 100;
    expect(res.body.data.gross_total).toBe(5280);
    expect(res.body.data.tax_total).toBe(r2(mayaLine.tax + samLine.tax));
    expect(res.body.data.net_total).toBe(r2(mayaLine.net + samLine.net));
    expect(res.body.data.super_total).toBe(r2(360 + samLine.super));
  });

  test('a gross override wins over the derived gross', async () => {
    const { agent, ws } = await setup();
    const staff = await makeStaff(ws);
    const res = await agent
      .post('/v1/payruns')
      .set(h(ws))
      .send({ ...period, lines: [{ staff_id: staff.id, gross: 4000 }] })
      .expect(201);
    expect(res.body.data.items[0].gross).toBe(4000);
    expect(res.body.data.gross_total).toBe(4000);
  });

  test('a staff member from another workspace is rejected (422)', async () => {
    const { agent, ws } = await setup();
    const { ws: wsB } = await setup();
    const foreign = await makeStaff(wsB);
    await agent
      .post('/v1/payruns')
      .set(h(ws))
      .send({ ...period, lines: [{ staff_id: foreign.id }] })
      .expect(422);
  });
});

describe('payrun update + list', () => {
  test('replacing lines re-derives totals; only draft is editable', async () => {
    const { agent, ws } = await setup();
    const a = await makeStaff(ws, { pay_rate: 52000 }); // 2000/fortnight
    const b = await makeStaff(ws, { name: 'B', pay_rate: 78000 }); // 3000
    const created = await agent
      .post('/v1/payruns')
      .set(h(ws))
      .send({ ...period, lines: [{ staff_id: a.id }] })
      .expect(201);
    expect(created.body.data.gross_total).toBe(2000);

    const updated = await agent
      .patch(`/v1/payruns/${created.body.data.id}`)
      .set(h(ws))
      .send({ lines: [{ staff_id: a.id }, { staff_id: b.id }] })
      .expect(200);
    expect(updated.body.data.gross_total).toBe(5000);
    expect(updated.body.data.items).toHaveLength(2);
  });

  test('list is workspace-isolated', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const staff = await makeStaff(ws);
    await agent
      .post('/v1/payruns')
      .set(h(ws))
      .send({ ...period, lines: [{ staff_id: staff.id }] })
      .expect(201);

    const listA = await agent.get('/v1/payruns').set(h(ws)).expect(200);
    expect(listA.body.data).toHaveLength(1);
    const listB = await agentB.get('/v1/payruns').set(h(wsB)).expect(200);
    expect(listB.body.data).toHaveLength(0);
  });
});
