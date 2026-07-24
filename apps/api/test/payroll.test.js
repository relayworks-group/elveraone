/**
 * Payroll integration tests (Epic 9) — real HTTP layer via supertest against
 * MySQL + Redis, with direct ledger assertions for the posting side.
 *
 * Requires:  DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, createUser, createWorkspace, resetDb } from './helpers.js';
import { sequelize } from '../src/db/connection.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await closeConnections();
});

const H = (wsId) => ({ 'X-Workspace-Id': wsId });

async function setup() {
  const alice = await createUser();
  const ws = await createWorkspace(alice.agent, { has_staff: true, is_gst_registered: true });
  await alice.agent.post('/v1/accounts/seed-defaults').set(H(ws.id)).expect(201);
  return { agent: alice.agent, wsId: ws.id };
}

async function countRows(wsId, table, where = '') {
  const [rows] = await sequelize.query(
    `SELECT COUNT(*) AS c FROM ${table} WHERE workspace_id = ?${where ? ` AND ${where}` : ''}`,
    { replacements: [wsId] },
  );
  return Number(rows[0].c);
}

describe('Staff PII encryption', () => {
  test('TFN and bank details are stored encrypted and never returned', async () => {
    const { agent, wsId } = await setup();
    const res = await agent
      .post('/v1/payroll/staff')
      .set(H(wsId))
      .send({
        first_name: 'Jane',
        last_name: 'Doe',
        pay_basis: 'salary',
        pay_rate: 78000,
        tfn: '123456782',
        bank_bsb: '123-456',
        bank_account: '12345678',
      })
      .expect(201);

    // API response exposes only presence flags, never the plaintext.
    expect(res.body.data.tfn).toBeUndefined();
    expect(res.body.data.tfn_set).toBe(true);
    expect(res.body.data.bank_account_set).toBe(true);

    // The stored column is ciphertext (versioned v1: prefix), not the raw TFN.
    const [rows] = await sequelize.query(
      'SELECT tfn_encrypted FROM staff_members WHERE workspace_id = ?',
      { replacements: [wsId] },
    );
    expect(rows[0].tfn_encrypted).toMatch(/^v1:/);
    expect(rows[0].tfn_encrypted).not.toContain('123456782');
  });
});

describe('Pay run lifecycle + posting', () => {
  async function createSalariedStaff(agent, wsId) {
    const res = await agent
      .post('/v1/payroll/staff')
      .set(H(wsId))
      .send({
        first_name: 'Sam',
        last_name: 'Smith',
        pay_basis: 'salary',
        pay_rate: 78000,
        tax_scale: '2',
        super_rate: 0.12,
        super_fund_name: 'AustralianSuper',
      })
      .expect(201);
    return res.body.data;
  }

  test('process calculates tax/super/net, posts a balanced journal, and accrues super', async () => {
    const { agent, wsId } = await setup();
    await createSalariedStaff(agent, wsId);

    const created = await agent
      .post('/v1/payroll/payruns')
      .set(H(wsId))
      .send({
        period_start: '2026-07-01',
        period_end: '2026-07-14',
        payment_date: '2026-07-15',
        pay_frequency: 'fortnightly',
      })
      .expect(201);
    const payrunId = created.body.data.id;
    expect(created.body.data.items).toHaveLength(1);

    const processed = await agent
      .post(`/v1/payroll/payruns/${payrunId}/process`)
      .set(H(wsId))
      .expect(200);
    const pr = processed.body.data;
    expect(pr.status).toBe('processed');
    expect(Number(pr.total_gross)).toBeCloseTo(3000, 2); // 78000 / 26
    expect(Number(pr.total_super)).toBeCloseTo(360, 2); // 12%
    expect(Number(pr.total_tax)).toBeGreaterThan(0);
    expect(Number(pr.total_net)).toBeCloseTo(
      Number(pr.total_gross) - Number(pr.total_tax),
      2,
    );

    // Journal balances: Σdebits === Σcredits, and wages expense == gross.
    const [lines] = await sequelize.query(
      `SELECT t.debit, t.credit, a.code FROM transactions t
       JOIN journal_entries j ON j.id = t.journal_entry_id
       JOIN accounts a ON a.id = t.account_id
       WHERE j.workspace_id = ? AND j.source_type = 'payrun'`,
      { replacements: [wsId] },
    );
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBeCloseTo(credit, 2);
    const wages = lines.find((l) => l.code === '6200');
    expect(Number(wages.debit)).toBeCloseTo(Number(pr.total_gross), 2);

    // One super contribution accrued.
    const superList = await agent.get('/v1/payroll/super-contributions').set(H(wsId)).expect(200);
    expect(superList.body.data).toHaveLength(1);
    expect(superList.body.data[0].status).toBe('accrued');
  });

  test('re-processing does not double-post or double-accrue', async () => {
    const { agent, wsId } = await setup();
    await createSalariedStaff(agent, wsId);
    const created = await agent
      .post('/v1/payroll/payruns')
      .set(H(wsId))
      .send({
        period_start: '2026-07-01',
        period_end: '2026-07-14',
        payment_date: '2026-07-15',
        pay_frequency: 'fortnightly',
      })
      .expect(201);
    const id = created.body.data.id;

    await agent.post(`/v1/payroll/payruns/${id}/process`).set(H(wsId)).expect(200);
    await agent.post(`/v1/payroll/payruns/${id}/process`).set(H(wsId)).expect(200); // no-op

    expect(await countRows(wsId, 'journal_entries', "source_type = 'payrun'")).toBe(1);
    expect(await countRows(wsId, 'super_contributions')).toBe(1);
  });

  test('mark-paid posts the bank leg once; replay is a no-op', async () => {
    const { agent, wsId } = await setup();
    await createSalariedStaff(agent, wsId);
    const created = await agent
      .post('/v1/payroll/payruns')
      .set(H(wsId))
      .send({
        period_start: '2026-07-01',
        period_end: '2026-07-14',
        payment_date: '2026-07-15',
        pay_frequency: 'fortnightly',
      })
      .expect(201);
    const id = created.body.data.id;

    // Cannot mark a draft paid.
    await agent.post(`/v1/payroll/payruns/${id}/mark-paid`).set(H(wsId)).expect(409);

    await agent.post(`/v1/payroll/payruns/${id}/process`).set(H(wsId)).expect(200);
    const paid = await agent.post(`/v1/payroll/payruns/${id}/mark-paid`).set(H(wsId)).expect(200);
    expect(paid.body.data.status).toBe('paid');

    await agent.post(`/v1/payroll/payruns/${id}/mark-paid`).set(H(wsId)).expect(200); // no-op
    expect(await countRows(wsId, 'journal_entries', "source_type = 'payrun_payment'")).toBe(1);
  });
});

describe('Tenant isolation', () => {
  test('a workspace cannot see another workspace staff or pay runs', async () => {
    const { agent: aAgent, wsId: aWs } = await setup();
    await aAgent
      .post('/v1/payroll/staff')
      .set(H(aWs))
      .send({ first_name: 'A', last_name: 'One', pay_basis: 'salary', pay_rate: 60000 })
      .expect(201);

    const bob = await createUser();
    const bWs = await createWorkspace(bob.agent, { has_staff: true });

    // Bob only sees his own (empty) staff list.
    const bobList = await bob.agent.get('/v1/payroll/staff').set(H(bWs.id)).expect(200);
    expect(bobList.body.data).toHaveLength(0);

    // Bob cannot read workspace A's payroll at all (not a member).
    const cross = await bob.agent.get('/v1/payroll/staff').set(H(aWs));
    expect([403, 404]).toContain(cross.status);
  });
});
