/**
 * Bank feed sync (Jira 6.5 / 6.6).
 *
 * Drives bankSyncService directly rather than through a running BullMQ worker —
 * the queue is just transport, and the behaviour worth pinning is the import
 * itself: dedup on re-run, the initial-vs-incremental window, and the sign
 * normalisation that differs between providers.
 */
import { db } from '../src/db/models/index.js';
import { config } from '../src/lib/config.js';
import { bankSyncService, resolveSince } from '../src/modules/banking/bank-sync.service.js';
import { bankingRepository } from '../src/modules/banking/banking.repository.js';
import { setBasiqFixtures, resetBasiqFixtures, basiqCalls } from '../src/integrations/basiq/fake.js';
import { BasiqError } from '../src/integrations/basiq/client.js';
import { mapPlaidTransaction, plaidExternalId } from '../src/integrations/plaid/mappers.js';
import { bankSyncQueue } from '../src/queues/bank-sync.queue.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { BasiqConnection, BankAccount, ImportedTransaction } = db;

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

const ACCOUNTS = [{ id: 'acc-1', name: 'Business', accountNo: '123456789', currency: 'AUD' }];

const TXNS = [
  {
    id: 'tx-1',
    account: 'acc-1',
    postDate: '2026-08-01T00:00:00Z',
    amount: '-84.50',
    description: 'OFFICEWORKS',
  },
  {
    id: 'tx-2',
    account: 'acc-1',
    postDate: '2026-08-02T00:00:00Z',
    amount: '1250.00',
    description: 'INVOICE PAYMENT',
  },
  {
    id: 'tx-3',
    account: 'acc-1',
    postDate: '2026-08-03T00:00:00Z',
    amount: '-19.99',
    description: 'SAAS SUBSCRIPTION',
  },
];

/** Connect a workspace and return its live basiq connection row. */
async function connected(fixtures = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  setBasiqFixtures({ accounts: ACCOUNTS, ...fixtures });
  await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
  await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);
  const connection = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
  return { agent, ws, connection };
}

function sync(ws, connection, mode = 'initial') {
  return bankSyncService.syncConnection({
    workspaceId: ws.id,
    provider: 'basiq',
    connectionId: connection.id,
    mode,
  });
}

describe('import', () => {
  test('imports feed rows and stamps the watermark', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });

    const result = await sync(ws, connection);
    expect(result).toMatchObject({ accounts: 1, imported: 3 });

    const rows = await ImportedTransaction.findAll({
      where: { workspace_id: ws.id },
      order: [['date', 'ASC']],
    });
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.status === 'unmatched')).toBe(true);
    expect(rows[0].external_id).toBe('tx-1');
    expect(rows[0].description).toBe('OFFICEWORKS');

    const after = await BasiqConnection.findByPk(connection.id);
    expect(after.last_synced_at).toBeTruthy();

    const feed = await BankAccount.findOne({ where: { workspace_id: ws.id } });
    expect(feed.last_synced_at).toBeTruthy();
  });

  test('re-running the identical fixture imports nothing (dedup on external_id)', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    await sync(ws, connection);

    const second = await sync(ws, connection, 'incremental');
    expect(second.imported).toBe(0);
    expect(await ImportedTransaction.count({ where: { workspace_id: ws.id } })).toBe(3);
  });

  test('an overlapping window imports only the genuinely new lines', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    await sync(ws, connection);

    // The next pull re-sends the tail of the window plus one new line — exactly
    // what the incremental overlap is designed to produce.
    setBasiqFixtures({
      accounts: ACCOUNTS,
      transactions: [
        ...TXNS.slice(1),
        {
          id: 'tx-4',
          account: 'acc-1',
          postDate: '2026-08-04T00:00:00Z',
          amount: '-5.00',
          description: 'BANK FEE',
        },
      ],
    });
    const second = await sync(ws, connection, 'incremental');
    expect(second.imported).toBe(1);
    expect(await ImportedTransaction.count({ where: { workspace_id: ws.id } })).toBe(4);
  });

  test('duplicate lines within one page are collapsed', async () => {
    const { ws, connection } = await connected({ transactions: [TXNS[0], TXNS[0], TXNS[1]] });
    const result = await sync(ws, connection);
    expect(result.imported).toBe(2);
  });

  test('lines for an unlinked provider account are skipped, not invented', async () => {
    const { ws, connection } = await connected({
      transactions: [
        ...TXNS,
        { id: 'tx-x', account: 'acc-unknown', postDate: '2026-08-05T00:00:00Z', amount: '-1.00' },
      ],
    });
    const result = await sync(ws, connection);
    expect(result.imported).toBe(3);
    expect(await BankAccount.count({ where: { workspace_id: ws.id } })).toBe(1);
  });

  test('a revoked connection is skipped rather than retried', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    await BasiqConnection.update({ status: 'revoked' }, { where: { id: connection.id } });

    const result = await sync(ws, connection);
    expect(result.skipped).toBe('revoked');
    expect(await ImportedTransaction.count({ where: { workspace_id: ws.id } })).toBe(0);
  });
});

describe('sync window', () => {
  test('initial reaches back the configured history, incremental only overlaps', () => {
    const now = new Date('2026-08-07T00:00:00Z');
    const fresh = { last_synced_at: null };
    const synced = { last_synced_at: new Date('2026-08-06T00:00:00Z') };

    const initial = resolveSince(fresh, 'initial', now);
    const days = Math.round((now - initial) / 86_400_000);
    expect(days).toBe(config.banking.initialSyncDays);

    // Incremental steps back a few days from the watermark, because banks post
    // settlement late — a strict "since last sync" window would lose those
    // lines permanently.
    const incremental = resolveSince(synced, 'incremental', now);
    const overlapDays = Math.round((synced.last_synced_at - incremental) / 86_400_000);
    expect(overlapDays).toBe(config.banking.incrementalOverlapDays);
  });

  test('a connection that has never synced falls back to the initial window', () => {
    const now = new Date('2026-08-07T00:00:00Z');
    const since = resolveSince({ last_synced_at: null }, 'incremental', now);
    expect(Math.round((now - since) / 86_400_000)).toBe(config.banking.initialSyncDays);
  });

  test('the initial run requests the wider window from the provider', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    await sync(ws, connection, 'initial');

    const call = basiqCalls().find((c) => c.method === 'listTransactions');
    const days = Math.round((Date.now() - call.opts.since.getTime()) / 86_400_000);
    expect(days).toBe(config.banking.initialSyncDays);
  });
});

describe('sign conventions', () => {
  test('Basiq negatives pass through as money out', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    await sync(ws, connection);

    const rows = await ImportedTransaction.findAll({ where: { workspace_id: ws.id }, raw: true });
    const byExternal = Object.fromEntries(rows.map((r) => [r.external_id, Number(r.amount)]));
    expect(byExternal['tx-1']).toBe(-84.5); // money out
    expect(byExternal['tx-2']).toBe(1250); // money in
  });

  test('Plaid amounts are NEGATED — its sign is the inverse of ours', () => {
    // Plaid: positive amount = money leaving the account.
    expect(mapPlaidTransaction({ transaction_id: 'p1', amount: 84.5, date: '2026-08-01' }).amount).toBe(
      -84.5,
    );
    expect(mapPlaidTransaction({ transaction_id: 'p2', amount: -1250, date: '2026-08-02' }).amount).toBe(
      1250,
    );
  });

  test('Plaid synthesises a stable external_id when one is missing', () => {
    const raw = { account_id: 'a1', date: '2026-08-01', amount: 10, name: 'COFFEE' };
    expect(plaidExternalId(raw)).toBe(plaidExternalId({ ...raw }));
    expect(plaidExternalId(raw)).not.toBe(plaidExternalId({ ...raw, amount: 11 }));
  });
});

describe('failure handling', () => {
  test('a non-retryable provider error marks the connection revoked', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    setBasiqFixtures({
      accounts: new BasiqError('consent withdrawn', {
        status: 403,
        code: 'basiq_consent_revoked',
        retryable: false,
      }),
    });

    await expect(sync(ws, connection)).rejects.toMatchObject({ retryable: false });

    // The worker's failed hook is what records it; call the same seam.
    await bankSyncService.markConnectionFailed(ws.id, 'basiq', connection.id, {
      code: 'basiq_consent_revoked',
      message: 'consent withdrawn',
    });
    const after = await BasiqConnection.findByPk(connection.id);
    expect(after.status).toBe('revoked');
    expect(after.error_message).toBe('consent withdrawn');
  });

  test('a retryable error leaves the connection active for the next attempt', async () => {
    const { ws, connection } = await connected({ transactions: TXNS });
    setBasiqFixtures({
      accounts: new BasiqError('rate limited', {
        status: 429,
        code: 'basiq_rate_limited',
        retryable: true,
      }),
    });

    await expect(sync(ws, connection)).rejects.toMatchObject({ retryable: true });

    await bankSyncService.markConnectionFailed(ws.id, 'basiq', connection.id, {
      code: 'basiq_rate_limited',
      message: 'rate limited',
    });
    const after = await BasiqConnection.findByPk(connection.id);
    expect(after.status).toBe('error'); // not revoked — the sweep will retry
  });

  test('a long provider message is truncated before it hits the column', async () => {
    const { ws, connection } = await connected();
    await bankSyncService.markConnectionFailed(ws.id, 'basiq', connection.id, {
      code: 'basiq_unavailable',
      message: 'x'.repeat(900),
    });
    const after = await BasiqConnection.findByPk(connection.id);
    expect(after.error_message).toHaveLength(500);
  });
});

describe('token access', () => {
  test('the decrypt seam is workspace-scoped', async () => {
    const { ws, connection } = await connected();
    const row = await BasiqConnection.findByPk(connection.id);
    expect(bankingRepository.getDecryptedToken('basiq', row)).toBe('server-token-fixture');

    // Same ciphertext, wrong tenant → the HKDF key differs and GCM auth fails.
    row.workspace_id = '0'.repeat(26);
    expect(() => bankingRepository.getDecryptedToken('basiq', row)).toThrow();
    void ws;
  });
});
