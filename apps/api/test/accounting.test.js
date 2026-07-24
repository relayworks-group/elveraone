/**
 * Accounting foundation integration tests (chart of accounts, seeder, posting
 * service, manual journals). Real HTTP layer via supertest against MySQL+Redis.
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
  return agent.post('/v1/accounts/seed-defaults').set('X-Workspace-Id', wsId).expect(201);
}

async function listAccounts(agent, wsId) {
  const res = await agent
    .get('/v1/accounts')
    .set('X-Workspace-Id', wsId)
    .query({ limit: 500 })
    .expect(200);
  return res.body.data;
}

describe('Chart of accounts + seeder', () => {
  test('seed-defaults is idempotent', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);

    const first = await seedAccounts(alice.agent, wsA.id);
    expect(first.body.data.created_count).toBeGreaterThan(0);

    const before = (await listAccounts(alice.agent, wsA.id)).length;

    const second = await seedAccounts(alice.agent, wsA.id);
    expect(second.body.data.created_count).toBe(0);

    const after = (await listAccounts(alice.agent, wsA.id)).length;
    expect(after).toBe(before);
  });

  test('accounts are isolated per workspace', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await createWorkspace(bob.agent);

    await seedAccounts(alice.agent, wsA.id);
    // Bob is not a member of wsA — cannot read its accounts.
    const res = await bob.agent.get('/v1/accounts').set('X-Workspace-Id', wsA.id);
    expect([403, 404]).toContain(res.status);
  });

  test('an account with posted transactions cannot be deleted', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);
    const accounts = await listAccounts(alice.agent, wsA.id);
    const bank = accounts.find((a) => a.code === '1000');
    const revenue = accounts.find((a) => a.code === '4000');

    await alice.agent
      .post('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .send({
        entry_date: '2026-07-01',
        memo: 'Test entry',
        lines: [
          { account_id: bank.id, debit: 100 },
          { account_id: revenue.id, credit: 100 },
        ],
      })
      .expect(201);

    const res = await alice.agent
      .delete(`/v1/accounts/${bank.id}`)
      .set('X-Workspace-Id', wsA.id);
    expect(res.status).toBe(409);
  });
});

describe('Manual journals', () => {
  test('a balanced journal posts; an unbalanced one is rejected', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);
    const accounts = await listAccounts(alice.agent, wsA.id);
    const bank = accounts.find((a) => a.code === '1000');
    const revenue = accounts.find((a) => a.code === '4000');

    const ok = await alice.agent
      .post('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .send({
        entry_date: '2026-07-01',
        lines: [
          { account_id: bank.id, debit: 50 },
          { account_id: revenue.id, credit: 50 },
        ],
      })
      .expect(201);
    const lines = ok.body.data.lines;
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBe(credit);

    const bad = await alice.agent
      .post('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .send({
        entry_date: '2026-07-01',
        lines: [
          { account_id: bank.id, debit: 50 },
          { account_id: revenue.id, credit: 40 },
        ],
      });
    expect(bad.status).toBe(422);
  });

  test('a journal referencing another workspace account is rejected', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const wsB = await createWorkspace(bob.agent);
    await seedAccounts(alice.agent, wsA.id);
    await seedAccounts(bob.agent, wsB.id);

    const aAccounts = await listAccounts(alice.agent, wsA.id);
    const bAccounts = await listAccounts(bob.agent, wsB.id);
    const aBank = aAccounts.find((a) => a.code === '1000');
    const bRevenue = bAccounts.find((a) => a.code === '4000');

    const res = await alice.agent
      .post('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .send({
        entry_date: '2026-07-01',
        lines: [
          { account_id: aBank.id, debit: 10 },
          { account_id: bRevenue.id, credit: 10 },
        ],
      });
    expect(res.status).toBe(422);
  });
});
