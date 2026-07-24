/**
 * Expenses (EPIC 8, story 8.3) integration tests. Real HTTP layer via supertest
 * against MySQL + Redis.
 *
 * Requires:  DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, createUser, createWorkspace, resetDb } from './helpers.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await closeConnections();
});

async function seedAccounts(agent, wsId) {
  await agent.post('/v1/accounts/seed-defaults').set('X-Workspace-Id', wsId).expect(201);
}

async function addExpense(agent, wsId, body) {
  return agent.post('/v1/expenses').set('X-Workspace-Id', wsId).send(body);
}

describe('Expenses CRUD + posting', () => {
  test('creating an expense splits GST and posts a balanced journal', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent); // GST-registered by default
    await seedAccounts(alice.agent, wsA.id);

    const res = await addExpense(alice.agent, wsA.id, {
      vendor_name: 'Officeworks',
      expense_date: '2026-07-01',
      description: 'Printer paper',
      total: 110,
      gst_status: 'taxable',
      status: 'paid',
    });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.subtotal)).toBe(100);
    expect(Number(res.body.data.gst_amount)).toBe(10);
    expect(Number(res.body.data.total)).toBe(110);
    expect(res.body.data.journal_entry_id).toBeTruthy();

    // The expense journal exists and balances.
    const journals = await alice.agent
      .get('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .query({ source_type: 'expense' })
      .expect(200);
    expect(journals.body.data.length).toBe(1);
    const lines = journals.body.data[0].lines;
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBe(credit);
    expect(debit).toBe(110);
  });

  test('creating an expense before the chart is seeded fails clearly', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const res = await addExpense(alice.agent, wsA.id, {
      expense_date: '2026-07-01',
      total: 55,
      gst_status: 'taxable',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('accounts_not_seeded');
  });

  test('expenses can be listed, updated, and soft-deleted', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    const created = (
      await addExpense(alice.agent, wsA.id, {
        vendor_name: 'Vendor',
        expense_date: '2026-07-01',
        total: 22,
      })
    ).body.data;

    await alice.agent
      .patch(`/v1/expenses/${created.id}`)
      .set('X-Workspace-Id', wsA.id)
      .send({ vendor_name: 'Renamed Vendor' })
      .expect(200);

    const detail = await alice.agent
      .get(`/v1/expenses/${created.id}`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(detail.body.data.vendor_name).toBe('Renamed Vendor');

    await alice.agent.delete(`/v1/expenses/${created.id}`).set('X-Workspace-Id', wsA.id).expect(200);
    const list = await alice.agent.get('/v1/expenses').set('X-Workspace-Id', wsA.id).expect(200);
    expect(list.body.data.map((e) => e.id)).not.toContain(created.id);
  });
});

describe('Expenses tenancy', () => {
  test('a user cannot read an expense from another workspace', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await createWorkspace(bob.agent);
    await seedAccounts(alice.agent, wsA.id);

    const created = (
      await addExpense(alice.agent, wsA.id, { expense_date: '2026-07-01', total: 10 })
    ).body.data;

    const res = await bob.agent.get(`/v1/expenses/${created.id}`).set('X-Workspace-Id', wsA.id);
    expect([403, 404]).toContain(res.status);
  });
});
