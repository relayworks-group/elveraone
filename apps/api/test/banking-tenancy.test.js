/**
 * Banking multi-tenant isolation (Jira 6.x, CLAUDE.md security item #10).
 *
 * Bank feeds hold a merchant's real financial position and provider consent, so
 * this is the highest-value isolation surface in the platform. Two things are
 * checked that a generic list-isolation sweep would miss:
 *
 *   - a cross-workspace id must 404, not 403 — a 403 confirms the row exists.
 *   - every reference in a match body is re-resolved inside the workspace, so
 *     a valid-looking id from another tenant cannot pull its data into our GL.
 */
import { db } from '../src/db/models/index.js';
import { generateId } from '../src/lib/ids.js';
import { decryptField } from '../src/lib/crypto.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { setBasiqFixtures, resetBasiqFixtures } from '../src/integrations/basiq/fake.js';
import { bankSyncQueue } from '../src/queues/bank-sync.queue.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { BankAccount, ImportedTransaction, BasiqConnection, Journal } = db;

beforeEach(async () => {
  await resetDb();
  resetBasiqFixtures();
  await bankSyncQueue.drain(true);
});

afterAll(async () => {
  await bankSyncQueue.close();
  await closeConnections();
});

const h = (ws) => ({ 'X-Workspace-Id': ws.id });

/** Two fully independent tenants, each with a feed and one unmatched line. */
async function twoTenants() {
  const alice = await createUser();
  const bob = await createUser();
  const wsA = await createWorkspace(alice.agent);
  const wsB = await createWorkspace(bob.agent);
  const chartA = await ensureDefaultChart(wsA.id);
  const chartB = await ensureDefaultChart(wsB.id);

  const feedA = await BankAccount.create({
    workspace_id: wsA.id,
    chart_account_id: chartA.get('cash_at_bank').id,
    name: 'Alice Everyday',
  });
  const feedB = await BankAccount.create({
    workspace_id: wsB.id,
    chart_account_id: chartB.get('cash_at_bank').id,
    name: 'Bob Everyday',
  });

  const txnA = await ImportedTransaction.create({
    id: generateId(),
    workspace_id: wsA.id,
    bank_account_id: feedA.id,
    external_id: 'a-1',
    date: '2026-08-01',
    description: 'ALICE COFFEE',
    amount: -110,
  });
  const txnB = await ImportedTransaction.create({
    id: generateId(),
    workspace_id: wsB.id,
    bank_account_id: feedB.id,
    external_id: 'b-1',
    date: '2026-08-01',
    description: 'BOB COFFEE',
    amount: -110,
  });

  return { alice, bob, wsA, wsB, chartA, chartB, feedA, feedB, txnA, txnB };
}

describe('list isolation', () => {
  test('bank accounts, transactions and rules only ever show own-workspace rows', async () => {
    const { alice, wsA, chartA } = await twoTenants();
    await alice.agent
      .post('/v1/reconciliation-rules')
      .set(h(wsA))
      .send({
        name: 'Alice rule',
        match_description_contains: 'ALICE',
        action_account_id: chartA.get('operating_expenses').id,
      })
      .expect(201);

    const feeds = await alice.agent.get('/v1/bank-accounts').set(h(wsA)).expect(200);
    expect(feeds.body.data.map((f) => f.name)).toEqual(['Alice Everyday']);

    const txns = await alice.agent.get('/v1/imported-transactions').set(h(wsA)).expect(200);
    expect(txns.body.data.map((t) => t.description)).toEqual(['ALICE COFFEE']);

    const rules = await alice.agent.get('/v1/reconciliation-rules').set(h(wsA)).expect(200);
    expect(rules.body.data.map((r) => r.name)).toEqual(['Alice rule']);

    const overview = await alice.agent.get('/v1/banking').set(h(wsA)).expect(200);
    expect(overview.body.data.unmatched_count).toBe(1);
    expect(overview.body.data.bank_accounts).toHaveLength(1);
  });
});

describe('spoofed workspace header', () => {
  test('every banking read is rejected without leaking whether the row exists', async () => {
    const { bob, wsA, feedA, txnA } = await twoTenants();

    for (const path of [
      '/v1/bank-accounts',
      `/v1/bank-accounts/${feedA.id}`,
      '/v1/imported-transactions',
      `/v1/imported-transactions/${txnA.id}`,
      '/v1/reconciliation-rules',
      '/v1/banking',
      '/v1/banking/connections',
    ]) {
      const res = await bob.agent.get(path).set(h(wsA));
      expect([403, 404]).toContain(res.status);
    }
  });

  test('writes are rejected too', async () => {
    const { bob, wsA, feedA, txnA, chartA } = await twoTenants();

    const del = await bob.agent.delete(`/v1/bank-accounts/${feedA.id}`).set(h(wsA));
    expect([403, 404]).toContain(del.status);

    const match = await bob.agent
      .post('/v1/reconciliation/match')
      .set(h(wsA))
      .send({
        imported_transaction_id: txnA.id,
        reference_type: 'account',
        reference_id: chartA.get('operating_expenses').id,
      });
    expect([403, 404]).toContain(match.status);

    const sync = await bob.agent.post('/v1/banking/sync').set(h(wsA)).send({});
    expect([403, 404]).toContain(sync.status);
  });
});

describe('cross-tenant references inside a valid workspace', () => {
  test("matching another tenant's transaction 404s rather than confirming it exists", async () => {
    const { bob, wsB, chartB, txnA } = await twoTenants();

    const res = await bob.agent
      .post('/v1/reconciliation/match')
      .set(h(wsB))
      .send({
        // A real id — from Alice's workspace.
        imported_transaction_id: txnA.id,
        reference_type: 'account',
        reference_id: chartB.get('operating_expenses').id,
      })
      .expect(404);
    expect(res.body.error.code).toBe('not_found');

    // Nothing was posted in either ledger.
    expect(await Journal.count()).toBe(0);
    expect((await ImportedTransaction.findByPk(txnA.id)).status).toBe('unmatched');
  });

  test("matching to another tenant's account, invoice or expense is refused", async () => {
    const { bob, wsB, chartA, txnB } = await twoTenants();

    for (const reference_type of ['account', 'invoice', 'expense']) {
      const res = await bob.agent
        .post('/v1/reconciliation/match')
        .set(h(wsB))
        .send({
          imported_transaction_id: txnB.id,
          reference_type,
          reference_id: chartA.get('operating_expenses').id,
        });
      expect([404, 422]).toContain(res.status);
    }
    expect(await Journal.count()).toBe(0);
  });

  test("a bank account cannot point at another tenant's chart account", async () => {
    const { bob, wsB, chartA } = await twoTenants();
    await bob.agent
      .post('/v1/bank-accounts')
      .set(h(wsB))
      .send({ name: 'Sneaky', chart_account_id: chartA.get('cash_at_bank').id })
      .expect(422);
  });

  test("a rule cannot point at another tenant's account or feed", async () => {
    const { bob, wsB, chartA, chartB, feedA } = await twoTenants();

    await bob.agent
      .post('/v1/reconciliation-rules')
      .set(h(wsB))
      .send({
        name: 'Sneaky',
        match_description_contains: 'X',
        action_account_id: chartA.get('operating_expenses').id,
      })
      .expect(422);

    await bob.agent
      .post('/v1/reconciliation-rules')
      .set(h(wsB))
      .send({
        name: 'Sneaky feed',
        match_description_contains: 'X',
        action_account_id: chartB.get('operating_expenses').id,
        bank_account_id: feedA.id,
      })
      .expect(422);
  });

  test('applying rules never reaches across the tenant boundary', async () => {
    const { alice, wsA, chartA, txnB } = await twoTenants();
    await alice.agent
      .post('/v1/reconciliation-rules')
      .set(h(wsA))
      .send({
        name: 'Catch coffee',
        match_description_contains: 'COFFEE', // matches BOTH tenants' descriptions
        action_account_id: chartA.get('operating_expenses').id,
        auto_apply: true,
      })
      .expect(201);

    const res = await alice.agent.post('/v1/reconciliation-rules/apply').set(h(wsA)).send({}).expect(200);
    expect(res.body.data.auto_matched).toBe(1);

    // Bob's identically-described line is untouched.
    expect((await ImportedTransaction.findByPk(txnB.id)).status).toBe('unmatched');
  });
});

describe('provider credentials', () => {
  test('a token encrypted for one workspace is undecryptable from another', async () => {
    const { alice, wsA, wsB } = await twoTenants();
    setBasiqFixtures({ accounts: [], serverToken: 'tenant-a-token' });
    await alice.agent.post('/v1/banking/basiq/connect-init').set(h(wsA)).send({}).expect(201);
    await alice.agent.post('/v1/banking/basiq/connect-finalise').set(h(wsA)).send({}).expect(200);

    const row = await BasiqConnection.findOne({ where: { workspace_id: wsA.id } });
    expect(decryptField(row.token_encrypted, wsA.id)).toBe('tenant-a-token');
    // Per-workspace HKDF: even holding the ciphertext, the other tenant's key
    // fails GCM authentication rather than returning anything.
    expect(() => decryptField(row.token_encrypted, wsB.id)).toThrow();
  });

  test("disconnecting cannot target another tenant's connection", async () => {
    const { alice, bob, wsA, wsB } = await twoTenants();
    setBasiqFixtures({ accounts: [] });
    await alice.agent.post('/v1/banking/basiq/connect-init').set(h(wsA)).send({}).expect(201);
    const conn = await BasiqConnection.findOne({ where: { workspace_id: wsA.id } });

    await bob.agent.delete(`/v1/banking/connections/${conn.id}`).set(h(wsB)).expect(404);
    expect((await BasiqConnection.findByPk(conn.id)).status).toBe('pending');
  });
});
