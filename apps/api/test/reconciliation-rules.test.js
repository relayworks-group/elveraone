/**
 * Reconciliation rules + engine (Jira 6.9).
 *
 * Two things carry real risk here and are tested hardest: evaluation order must
 * be deterministic (an auto-apply rule that posts to a different account on
 * different runs is a silent accounting bug), and a single bad rule must never
 * abort a batch mid-import.
 */
import { db } from '../src/db/models/index.js';
import { generateId } from '../src/lib/ids.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { reconciliationService } from '../src/modules/reconciliation/reconciliation.service.js';
import { bankSyncService } from '../src/modules/banking/bank-sync.service.js';
import { setBasiqFixtures, resetBasiqFixtures } from '../src/integrations/basiq/fake.js';
import { bankSyncQueue } from '../src/queues/bank-sync.queue.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Account, BankAccount, ImportedTransaction, Journal, ReconciliationRule } = db;

beforeEach(async () => {
  await resetDb();
  resetBasiqFixtures();
  await bankSyncQueue.drain(true);
});

afterAll(async () => {
  await bankSyncQueue.close();
  await closeConnections();
});

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { is_gst_registered: true });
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
    external_id: `ext-${generateId()}`,
    date: '2026-08-01',
    description: 'STRIPE PAYOUT',
    amount: -110,
    status: 'unmatched',
    ...overrides,
  });
}

const rule = (chart, over = {}) => ({
  name: 'Stripe fees',
  match_description_contains: 'STRIPE',
  action_account_id: chart.get('operating_expenses').id,
  ...over,
});

describe('rule CRUD', () => {
  test('creates, reads, updates and soft-deletes', async () => {
    const { agent, ws, chart } = await setup();

    const created = await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { priority: 10, auto_apply: true }))
      .expect(201);
    expect(created.body.data).toMatchObject({
      name: 'Stripe fees',
      priority: 10,
      auto_apply: true,
      gst_treatment: 'inclusive',
      match_direction: 'any',
    });
    expect(created.body.data.action_account).toMatchObject({ code: '5100' });

    const patched = await agent
      .patch(`/v1/reconciliation-rules/${created.body.data.id}`)
      .set(h(ws))
      .send({ priority: 5, is_active: false })
      .expect(200);
    expect(patched.body.data).toMatchObject({ priority: 5, is_active: false });

    await agent.delete(`/v1/reconciliation-rules/${created.body.data.id}`).set(h(ws)).expect(200);
    const list = await agent.get('/v1/reconciliation-rules').set(h(ws)).expect(200);
    expect(list.body.data).toHaveLength(0);
  });

  test('rejects a rule with no conditions — it would code every line', async () => {
    const { agent, ws, chart } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send({ name: 'Catch all', action_account_id: chart.get('operating_expenses').id })
      .expect(422);
  });

  test('rejects emptying the last condition via PATCH', async () => {
    const { agent, ws, chart } = await setup();
    const created = await agent.post('/v1/reconciliation-rules').set(h(ws)).send(rule(chart)).expect(201);

    // The create schema caught this shape; a partial PATCH has to be re-checked
    // against the merged row or it slips through.
    await agent
      .patch(`/v1/reconciliation-rules/${created.body.data.id}`)
      .set(h(ws))
      .send({ match_description_contains: '' })
      .expect(422);
  });

  test('rejects an action account from another workspace', async () => {
    const { agent, ws } = await setup();
    const { agent: other } = await createUser();
    const otherWs = await createWorkspace(other);
    const otherChart = await ensureDefaultChart(otherWs.id);

    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(otherChart, { action_account_id: otherChart.get('operating_expenses').id }))
      .expect(422);
  });

  test('rejects an inactive action account — it would fail inside the worker', async () => {
    const { agent, ws, chart } = await setup();
    await Account.update({ is_active: false }, { where: { id: chart.get('operating_expenses').id } });
    await agent.post('/v1/reconciliation-rules').set(h(ws)).send(rule(chart)).expect(422);
  });

  test('rejects a min above a max', async () => {
    const { agent, ws, chart } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { match_amount_min: 500, match_amount_max: 10 }))
      .expect(422);
  });
});

describe('evaluation', () => {
  test('suggests without posting when auto_apply is false', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent.post('/v1/reconciliation-rules').set(h(ws)).send(rule(chart)).expect(201);
    const txn = await seedTxn(ws, feed);

    const res = await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
    expect(res.body.data).toEqual({ auto_matched: 0, suggested: 1 });

    const after = await ImportedTransaction.findByPk(txn.id);
    expect(after.status).toBe('unmatched');
    expect(after.suggested_account_id).toBe(chart.get('operating_expenses').id);
    expect(after.suggested_rule_id).toBeTruthy();
    // Crucially: nothing hit the ledger.
    expect(await Journal.count({ where: { workspace_id: ws.id } })).toBe(0);
  });

  test('posts and reconciles when auto_apply is true', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { auto_apply: true }))
      .expect(201);
    const txn = await seedTxn(ws, feed);

    const res = await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
    expect(res.body.data).toEqual({ auto_matched: 1, suggested: 0 });

    const after = await ImportedTransaction.findByPk(txn.id);
    expect(after.status).toBe('matched');
    // Unattended, so there is no user to attribute the posting to.
    expect(after.matched_by_user_id).toBeNull();
    const journal = await Journal.findByPk(after.matched_journal_id);
    expect(journal.source_type).toBe('bank_reconciliation');
    expect(journal.posted_by_user_id).toBeNull();
  });

  test('lowest priority number wins', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { name: 'Loser', priority: 50, action_account_id: chart.get('cogs').id }))
      .expect(201);
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { name: 'Winner', priority: 10 }))
      .expect(201);

    const txn = await seedTxn(ws, feed);
    await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);

    const after = await ImportedTransaction.findByPk(txn.id);
    expect(after.suggested_account_id).toBe(chart.get('operating_expenses').id);
  });

  test('equal priorities resolve deterministically to the older rule', async () => {
    const { agent, ws, chart, feed } = await setup();
    const first = await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { name: 'First', priority: 100 }))
      .expect(201);
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { name: 'Second', priority: 100, action_account_id: chart.get('cogs').id }))
      .expect(201);

    // Run it repeatedly: the whole point of the id tie-break is that this
    // cannot flip between runs.
    for (let i = 0; i < 3; i += 1) {
      const txn = await seedTxn(ws, feed);
      await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
      const after = await ImportedTransaction.findByPk(txn.id);
      expect(after.suggested_rule_id).toBe(first.body.data.id);
    }
  });

  test('inactive rules are skipped', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { is_active: false }))
      .expect(201);
    await seedTxn(ws, feed);

    const res = await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
    expect(res.body.data).toEqual({ auto_matched: 0, suggested: 0 });
  });

  test('a feed-scoped rule ignores other feeds', async () => {
    const { agent, ws, chart, feed } = await setup();
    const otherFeed = await BankAccount.create({
      workspace_id: ws.id,
      chart_account_id: chart.get('cash_at_bank').id,
      name: 'Savings',
    });
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { bank_account_id: otherFeed.id }))
      .expect(201);

    await seedTxn(ws, feed);
    const res = await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
    expect(res.body.data.suggested).toBe(0);
  });

  test('direction and amount conditions are honoured', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(
        rule(chart, {
          match_description_contains: null,
          match_direction: 'money_in',
          match_amount_min: 1000,
        }),
      )
      .expect(201);

    await seedTxn(ws, feed, { amount: -2000, description: 'BIG SPEND' }); // wrong direction
    await seedTxn(ws, feed, { amount: 500, description: 'SMALL DEPOSIT' }); // under the floor
    const hit = await seedTxn(ws, feed, { amount: 1500, description: 'BIG DEPOSIT' });

    await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);

    const rows = await ImportedTransaction.findAll({ where: { workspace_id: ws.id }, raw: true });
    const suggested = rows.filter((r) => r.suggested_account_id);
    expect(suggested.map((r) => r.id)).toEqual([hit.id]);
  });

  test('an already-matched line is left alone', async () => {
    const { agent, ws, chart, feed } = await setup();
    await agent.post('/v1/reconciliation-rules').set(h(ws)).send(rule(chart)).expect(201);
    await seedTxn(ws, feed, { status: 'matched' });

    const res = await agent.post('/v1/reconciliation-rules/apply').set(h(ws)).send({}).expect(200);
    expect(res.body.data).toEqual({ auto_matched: 0, suggested: 0 });
  });

  test('one failing rule does not abort the batch', async () => {
    const { ws, chart, feed } = await setup();
    // An auto-apply rule pointing at the feed's own account: every match against
    // it throws. Written straight to the DB to bypass the create-time guard.
    await ReconciliationRule.create({
      workspace_id: ws.id,
      name: 'Broken',
      priority: 10,
      match_description_contains: 'BROKEN',
      action_account_id: chart.get('cash_at_bank').id,
      auto_apply: true,
    });
    await ReconciliationRule.create({
      workspace_id: ws.id,
      name: 'Good',
      priority: 20,
      match_description_contains: 'STRIPE',
      action_account_id: chart.get('operating_expenses').id,
      auto_apply: true,
    });

    await seedTxn(ws, feed, { description: 'BROKEN LINE' });
    const good = await seedTxn(ws, feed, { description: 'STRIPE PAYOUT' });

    const result = await reconciliationService.applyRulesTo(ws.id);

    // The broken row is skipped; the good one still reconciles.
    expect(result.auto_matched).toBe(1);
    expect((await ImportedTransaction.findByPk(good.id)).status).toBe('matched');
  });
});

describe('sync integration', () => {
  test('rules run over freshly imported rows', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent, { is_gst_registered: true });
    const chart = await ensureDefaultChart(ws.id);

    await agent
      .post('/v1/reconciliation-rules')
      .set(h(ws))
      .send(rule(chart, { auto_apply: true }))
      .expect(201);

    setBasiqFixtures({
      accounts: [{ id: 'acc-1', name: 'Business', accountNo: '123456789', currency: 'AUD' }],
      transactions: [
        {
          id: 'tx-1',
          account: 'acc-1',
          postDate: '2026-08-01T00:00:00Z',
          amount: '-110.00',
          description: 'STRIPE FEE',
        },
        {
          id: 'tx-2',
          account: 'acc-1',
          postDate: '2026-08-02T00:00:00Z',
          amount: '-42.00',
          description: 'UNRELATED',
        },
      ],
    });
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    const connection = await db.BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    const result = await bankSyncService.syncConnection({
      workspaceId: ws.id,
      provider: 'basiq',
      connectionId: connection.id,
      mode: 'initial',
    });

    expect(result).toMatchObject({ imported: 2, auto_matched: 1, suggested: 0 });

    const rows = await ImportedTransaction.findAll({ where: { workspace_id: ws.id }, raw: true });
    const byDesc = Object.fromEntries(rows.map((r) => [r.description, r.status]));
    expect(byDesc['STRIPE FEE']).toBe('matched');
    expect(byDesc['UNRELATED']).toBe('unmatched');
  });
});
