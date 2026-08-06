/**
 * Bank account CRUD (Jira 6.1).
 *
 * A bank account is a feed, not a ledger account — `chart_account_id` points at
 * the asset row reconciliation posts the bank leg into. The asset constraint is
 * the load-bearing one: postInvoicePayment hard-requires an asset, so a
 * non-asset link must fail here (422) rather than as a 500 at match time.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { BankAccount, ImportedTransaction, Account } = db;

beforeEach(resetDb);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup(overrides = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, overrides);
  const chart = await ensureDefaultChart(ws.id);
  return { agent, ws, chart };
}

const base = (chartAccountId) => ({
  name: 'Westpac Business',
  chart_account_id: chartAccountId,
  institution: 'Westpac',
  masked_number: '••••4321',
});

describe('bank account create', () => {
  test('creates a manual feed linked to a chart asset account', async () => {
    const { agent, ws, chart } = await setup();
    const cash = chart.get('cash_at_bank');

    const res = await agent.post('/v1/bank-accounts').set(h(ws)).send(base(cash.id)).expect(201);

    expect(res.body.data).toMatchObject({
      name: 'Westpac Business',
      institution: 'Westpac',
      masked_number: '••••4321',
      currency: 'AUD',
      // No provider was involved, so the feed reports as manual.
      provider: 'manual',
      is_active: true,
      chart_account_id: cash.id,
    });
    expect(res.body.data.chart_account).toMatchObject({ code: '1100', type: 'asset' });
  });

  test('rejects a chart account that is not an asset', async () => {
    const { agent, ws, chart } = await setup();
    const income = chart.get('sales_income');

    const res = await agent.post('/v1/bank-accounts').set(h(ws)).send(base(income.id)).expect(422);
    expect(res.body.error.message).toMatch(/must be an asset/i);
  });

  test('rejects an inactive chart account', async () => {
    const { agent, ws, chart } = await setup();
    const cash = chart.get('cash_at_bank');
    await Account.update({ is_active: false }, { where: { id: cash.id } });

    const res = await agent.post('/v1/bank-accounts').set(h(ws)).send(base(cash.id)).expect(422);
    expect(res.body.error.message).toMatch(/not active/i);
  });

  test('rejects a chart account belonging to another workspace', async () => {
    const { agent, ws } = await setup();
    const { agent: otherAgent } = await createUser();
    const otherWs = await createWorkspace(otherAgent);
    const otherChart = await ensureDefaultChart(otherWs.id);

    const res = await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send(base(otherChart.get('cash_at_bank').id))
      .expect(422);
    expect(res.body.error.message).toMatch(/not an account in this workspace/i);
  });

  test('ignores a client-supplied provider (the connect flow owns it)', async () => {
    const { agent, ws, chart } = await setup();
    // `provider` is not in the schema at all, and the schema is .strict().
    await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send({ ...base(chart.get('cash_at_bank').id), provider: 'basiq' })
      .expect(422);
  });
});

describe('bank account read + update', () => {
  test('lists, paginates by cursor, and filters', async () => {
    const { agent, ws, chart } = await setup();
    const cash = chart.get('cash_at_bank');
    for (const name of ['A feed', 'B feed', 'C feed']) {
      await agent
        .post('/v1/bank-accounts')
        .set(h(ws))
        .send({ ...base(cash.id), name })
        .expect(201);
    }

    const page1 = await agent.get('/v1/bank-accounts?limit=2').set(h(ws)).expect(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.next_cursor).toBeTruthy();

    const page2 = await agent
      .get(`/v1/bank-accounts?limit=2&cursor=${encodeURIComponent(page1.body.next_cursor)}`)
      .set(h(ws))
      .expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.next_cursor).toBeNull();

    // No overlap between pages.
    const ids = [...page1.body.data, ...page2.body.data].map((r) => r.id);
    expect(new Set(ids).size).toBe(3);

    const search = await agent.get('/v1/bank-accounts?q=B%20feed').set(h(ws)).expect(200);
    expect(search.body.data.map((r) => r.name)).toEqual(['B feed']);
  });

  test('patches fields and re-points the chart account', async () => {
    const { agent, ws, chart } = await setup();
    const created = await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send(base(chart.get('cash_at_bank').id))
      .expect(201);

    const other = await Account.create({
      workspace_id: ws.id,
      code: '1101',
      name: 'Westpac Everyday',
      type: 'asset',
      is_active: true,
    });

    const res = await agent
      .patch(`/v1/bank-accounts/${created.body.data.id}`)
      .set(h(ws))
      .send({ name: 'Renamed', chart_account_id: other.id, is_active: false })
      .expect(200);

    expect(res.body.data.name).toBe('Renamed');
    expect(res.body.data.is_active).toBe(false);
    expect(res.body.data.chart_account).toMatchObject({ code: '1101' });
  });

  test('refuses to re-point at a non-asset account', async () => {
    const { agent, ws, chart } = await setup();
    const created = await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send(base(chart.get('cash_at_bank').id))
      .expect(201);

    await agent
      .patch(`/v1/bank-accounts/${created.body.data.id}`)
      .set(h(ws))
      .send({ chart_account_id: chart.get('operating_expenses').id })
      .expect(422);
  });

  test('404s an unknown id', async () => {
    const { agent, ws } = await setup();
    await agent
      .get(`/v1/bank-accounts/${'0'.repeat(26)}`)
      .set(h(ws))
      .expect(404);
  });
});

describe('bank account delete', () => {
  test('refuses while reconciled transactions exist', async () => {
    const { agent, ws, chart } = await setup();
    const created = await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send(base(chart.get('cash_at_bank').id))
      .expect(201);

    await ImportedTransaction.create({
      workspace_id: ws.id,
      bank_account_id: created.body.data.id,
      external_id: 'ext-1',
      date: '2026-08-01',
      description: 'Reconciled line',
      amount: -110,
      status: 'matched',
    });

    const res = await agent.delete(`/v1/bank-accounts/${created.body.data.id}`).set(h(ws)).expect(422);
    expect(res.body.error.message).toMatch(/reconciled transaction/i);
  });

  test('soft-deletes and purges unreconciled feed rows so a re-import is clean', async () => {
    const { agent, ws, chart } = await setup();
    const created = await agent
      .post('/v1/bank-accounts')
      .set(h(ws))
      .send(base(chart.get('cash_at_bank').id))
      .expect(201);
    const id = created.body.data.id;

    await ImportedTransaction.bulkCreate([
      {
        id: 'T'.repeat(26),
        workspace_id: ws.id,
        bank_account_id: id,
        external_id: 'ext-1',
        date: '2026-08-01',
        amount: -10,
        status: 'unmatched',
      },
      {
        id: 'U'.repeat(26),
        workspace_id: ws.id,
        bank_account_id: id,
        external_id: 'ext-2',
        date: '2026-08-02',
        amount: -20,
        status: 'ignored',
      },
    ]);

    await agent.delete(`/v1/bank-accounts/${id}`).set(h(ws)).expect(200);

    expect(await ImportedTransaction.count({ where: { bank_account_id: id } })).toBe(0);
    // Soft delete — the row survives for any historical join.
    expect(await BankAccount.findByPk(id)).toBeNull();
    expect(await BankAccount.findByPk(id, { paranoid: false })).not.toBeNull();
    await agent.get(`/v1/bank-accounts/${id}`).set(h(ws)).expect(404);
  });
});

describe('chart account deletion guard', () => {
  test('an account backing a bank feed cannot be deleted', async () => {
    const { agent, ws } = await setup();
    // A user-created account: the system-account guard would otherwise fire
    // first and we would not be testing the feed guard.
    const account = await Account.create({
      workspace_id: ws.id,
      code: '1102',
      name: 'NAB Business',
      type: 'asset',
      is_active: true,
    });
    await agent.post('/v1/bank-accounts').set(h(ws)).send(base(account.id)).expect(201);

    const res = await agent.delete(`/v1/accounts/${account.id}`).set(h(ws)).expect(422);
    expect(res.body.error.message).toMatch(/backs 1 bank feed/i);

    // Removing the feed first releases it.
    const feeds = await agent.get('/v1/bank-accounts').set(h(ws)).expect(200);
    await agent.delete(`/v1/bank-accounts/${feeds.body.data[0].id}`).set(h(ws)).expect(200);
    await agent.delete(`/v1/accounts/${account.id}`).set(h(ws)).expect(200);
  });
});
