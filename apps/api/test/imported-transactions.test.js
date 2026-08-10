/**
 * Imported transaction feed (Jira 6.7) — filters, keyset pagination, ignore.
 *
 * The pagination assertions matter more than they look: the reconcile screen
 * loads pages while the sync worker is inserting, so a cursor that overlaps or
 * skips would silently hide a merchant's transactions.
 */
import { db } from '../src/db/models/index.js';
import { generateId } from '../src/lib/ids.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { ImportedTransaction, BankAccount } = db;

beforeEach(resetDb);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  const chart = await ensureDefaultChart(ws.id);
  const feedA = await BankAccount.create({
    workspace_id: ws.id,
    chart_account_id: chart.get('cash_at_bank').id,
    name: 'Everyday',
  });
  const feedB = await BankAccount.create({
    workspace_id: ws.id,
    chart_account_id: chart.get('cash_at_bank').id,
    name: 'Savings',
  });
  return { agent, ws, chart, feedA, feedB };
}

// bulkCreate skips beforeCreate, so ids are minted here — the same trap the
// sync path documents.
async function seed(ws, feed, rows) {
  await ImportedTransaction.bulkCreate(
    rows.map((r) => ({
      id: generateId(),
      workspace_id: ws.id,
      bank_account_id: feed.id,
      status: 'unmatched',
      ...r,
    })),
  );
}

describe('list + filters', () => {
  test('returns the feed newest first with the signed amount', async () => {
    const { agent, ws, feedA } = await setup();
    await seed(ws, feedA, [
      { external_id: 'a', date: '2026-08-01', amount: -84.5, description: 'OFFICEWORKS' },
      { external_id: 'b', date: '2026-08-03', amount: 1250, description: 'INVOICE PAYMENT' },
    ]);

    const res = await agent.get('/v1/imported-transactions').set(h(ws)).expect(200);
    expect(res.body.data.map((r) => r.date)).toEqual(['2026-08-03', '2026-08-01']);
    expect(res.body.data[0].amount).toBe(1250);
    expect(res.body.data[1].amount).toBe(-84.5);
    expect(res.body.data[0].bank_account).toMatchObject({ name: 'Everyday' });
    // Provider bookkeeping stays server-side.
    expect(res.body.data[0].external_id).toBeUndefined();
    expect(res.body.data[0].raw).toBeUndefined();
  });

  test('filters by bank account, status, date range and search', async () => {
    const { agent, ws, feedA, feedB } = await setup();
    await seed(ws, feedA, [
      { external_id: 'a1', date: '2026-08-01', amount: -10, description: 'COFFEE BEANS' },
      { external_id: 'a2', date: '2026-08-05', amount: -20, description: 'STRIPE PAYOUT', status: 'ignored' },
    ]);
    await seed(ws, feedB, [
      { external_id: 'b1', date: '2026-08-10', amount: -30, merchant_name: 'Coffee Supply Co' },
    ]);

    const byFeed = await agent
      .get(`/v1/imported-transactions?bank_account_id=${feedA.id}`)
      .set(h(ws))
      .expect(200);
    expect(byFeed.body.data).toHaveLength(2);

    const byStatus = await agent.get('/v1/imported-transactions?status=ignored').set(h(ws)).expect(200);
    expect(byStatus.body.data.map((r) => r.description)).toEqual(['STRIPE PAYOUT']);

    const byRange = await agent
      .get('/v1/imported-transactions?from=2026-08-04&to=2026-08-09')
      .set(h(ws))
      .expect(200);
    expect(byRange.body.data).toHaveLength(1);

    // Search spans description and merchant_name.
    const bySearch = await agent.get('/v1/imported-transactions?q=coffee').set(h(ws)).expect(200);
    expect(bySearch.body.data).toHaveLength(2);
  });

  test('paginates by cursor with no overlap and no gap', async () => {
    const { agent, ws, feedA } = await setup();
    // Two share a date, so the cursor has to break the tie on id too.
    await seed(ws, feedA, [
      { external_id: 'x1', date: '2026-08-01', amount: -1 },
      { external_id: 'x2', date: '2026-08-02', amount: -2 },
      { external_id: 'x3', date: '2026-08-02', amount: -3 },
      { external_id: 'x4', date: '2026-08-03', amount: -4 },
      { external_id: 'x5', date: '2026-08-04', amount: -5 },
    ]);

    const seen = [];
    let cursor;
    for (let page = 0; page < 5; page += 1) {
      const url = `/v1/imported-transactions?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const res = await agent.get(url).set(h(ws)).expect(200);
      seen.push(...res.body.data.map((r) => r.id));
      cursor = res.body.next_cursor;
      if (!cursor) break;
    }

    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5); // no row served twice
    expect(cursor).toBeNull();
  });
});

describe('ignore / restore', () => {
  test('parks and restores an unmatched line', async () => {
    const { agent, ws, feedA } = await setup();
    await seed(ws, feedA, [{ external_id: 'a', date: '2026-08-01', amount: -10 }]);
    const list = await agent.get('/v1/imported-transactions').set(h(ws)).expect(200);
    const id = list.body.data[0].id;

    const ignored = await agent.patch(`/v1/imported-transactions/${id}/ignore`).set(h(ws)).expect(200);
    expect(ignored.body.data.status).toBe('ignored');

    const restored = await agent.patch(`/v1/imported-transactions/${id}/unignore`).set(h(ws)).expect(200);
    expect(restored.body.data.status).toBe('unmatched');
  });

  test('refuses to ignore a reconciled line — that would orphan its journal', async () => {
    const { agent, ws, feedA } = await setup();
    await seed(ws, feedA, [{ external_id: 'a', date: '2026-08-01', amount: -10, status: 'matched' }]);
    const list = await agent.get('/v1/imported-transactions?status=matched').set(h(ws)).expect(200);

    const res = await agent
      .patch(`/v1/imported-transactions/${list.body.data[0].id}/ignore`)
      .set(h(ws))
      .expect(422);
    expect(res.body.error.message).toMatch(/unmatch it first/i);
  });

  test('bulk ignore skips rows that have already moved on', async () => {
    const { agent, ws, feedA } = await setup();
    await seed(ws, feedA, [
      { external_id: 'a', date: '2026-08-01', amount: -1 },
      { external_id: 'b', date: '2026-08-02', amount: -2 },
      { external_id: 'c', date: '2026-08-03', amount: -3, status: 'matched' },
    ]);
    const all = await agent.get('/v1/imported-transactions').set(h(ws)).expect(200);

    const res = await agent
      .post('/v1/imported-transactions/bulk-ignore')
      .set(h(ws))
      .send({ imported_transaction_ids: all.body.data.map((r) => r.id) })
      .expect(200);

    // The already-matched row is skipped rather than erroring the whole batch.
    expect(res.body.data).toEqual({ ignored: 2, skipped: 1 });
  });

  test('404s an unknown id', async () => {
    const { agent, ws } = await setup();
    await agent
      .get(`/v1/imported-transactions/${'0'.repeat(26)}`)
      .set(h(ws))
      .expect(404);
  });
});
