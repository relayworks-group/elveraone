/**
 * Basiq / Plaid connect flow (Jira 6.3, 6.4, 6.6).
 *
 * The security-critical assertions here are the token ones: a provider token
 * must be encrypted at rest and must never appear in an HTTP response. Those
 * are checked against the raw database row, not the projection, so a leak
 * cannot hide behind a helper.
 */
import { db } from '../src/db/models/index.js';
import { config } from '../src/lib/config.js';
import { decryptField } from '../src/lib/crypto.js';
import { setBasiqFixtures, resetBasiqFixtures } from '../src/integrations/basiq/fake.js';
import { bankSyncQueue } from '../src/queues/bank-sync.queue.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { BasiqConnection, BankAccount, PlaidConnection } = db;

const SERVER_TOKEN = 'super-secret-server-token-9911';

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
  const ws = await createWorkspace(agent);
  return { agent, ws };
}

const ACCOUNTS = [
  {
    id: 'acc-1',
    name: 'Business Transaction',
    accountNo: '123456789',
    institution: { name: 'Hooli Bank' },
    currency: 'AUD',
    balance: '4210.55',
  },
  {
    id: 'acc-2',
    name: 'Savings',
    accountNo: '987654321',
    institution: { name: 'Hooli Bank' },
    currency: 'AUD',
    balance: '15000.00',
  },
];

describe('basiq connect-init (6.3)', () => {
  test('creates a pending connection and returns a consent URL', async () => {
    const { agent, ws } = await setup();

    const res = await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);

    expect(res.body.data.consent_url).toMatch(/^https:\/\//);
    expect(res.body.data.connection_id).toBeTruthy();

    const row = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    expect(row.status).toBe('pending');
    expect(row.basiq_user_id).toBe('basiq-user-1');
  });

  test('reuses the existing Basiq user on a second init', async () => {
    const { agent, ws } = await setup();
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);

    expect(await BasiqConnection.count({ where: { workspace_id: ws.id } })).toBe(1);
  });

  test('503s with an actionable code when BASIQ_API_KEY is not set', async () => {
    const { agent, ws } = await setup();
    const original = config.basiq.apiKey;
    config.basiq.apiKey = '';
    try {
      const res = await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(503);
      expect(res.body.error.code).toBe('basiq_not_configured');
    } finally {
      config.basiq.apiKey = original;
    }
  });

  test('rejects a non-http redirect_url', async () => {
    const { agent, ws } = await setup();
    await agent
      .post('/v1/banking/basiq/connect-init')
      .set(h(ws))
      .send({ redirect_url: 'javascript:alert(1)' })
      .expect(422);
  });
});

describe('basiq connect-finalise (6.4)', () => {
  async function connect(agent, ws) {
    setBasiqFixtures({ accounts: ACCOUNTS, serverToken: SERVER_TOKEN });
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    return agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);
  }

  test('creates one feed per provider account and activates the connection', async () => {
    const { agent, ws } = await setup();
    const res = await connect(agent, ws);

    expect(res.body.data.bank_accounts).toHaveLength(2);
    expect(res.body.data.institutions).toContain('Hooli Bank');

    const feeds = await BankAccount.findAll({ where: { workspace_id: ws.id }, order: [['name', 'ASC']] });
    expect(feeds.map((f) => f.provider_account_id)).toEqual(['acc-1', 'acc-2']);
    // Masked tail only — never the full account number.
    expect(feeds[0].masked_number).toBe('••••6789');
    expect(feeds[0].masked_number).not.toContain('123456789');
    expect(feeds[0].chart_account_id).toBeTruthy();

    const conn = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    expect(conn.status).toBe('active');
  });

  test('is idempotent — a second finalise creates no extra feeds', async () => {
    const { agent, ws } = await setup();
    await connect(agent, ws);
    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    expect(await BankAccount.count({ where: { workspace_id: ws.id } })).toBe(2);
  });

  test('restores a previously disconnected feed instead of tripping the unique index', async () => {
    const { agent, ws } = await setup();
    await connect(agent, ws);

    const feeds = await agent.get('/v1/bank-accounts').set(h(ws)).expect(200);
    const target = feeds.body.data.find((f) => f.provider_account_id === 'acc-1');
    await agent.delete(`/v1/bank-accounts/${target.id}`).set(h(ws)).expect(200);
    expect(await BankAccount.count({ where: { workspace_id: ws.id } })).toBe(1);

    // Reconnecting must revive the soft-deleted row, not fail on the
    // (workspace, provider, provider_account_id) unique index.
    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    expect(await BankAccount.count({ where: { workspace_id: ws.id } })).toBe(2);
    const restored = await BankAccount.findByPk(target.id);
    expect(restored).not.toBeNull();
    expect(restored.is_active).toBe(true);
  });

  test('does not overwrite a chart account the merchant re-pointed', async () => {
    const { agent, ws } = await setup();
    await connect(agent, ws);

    const feeds = await agent.get('/v1/bank-accounts').set(h(ws)).expect(200);
    const target = feeds.body.data[0];
    const custom = await db.Account.create({
      workspace_id: ws.id,
      code: '1103',
      name: 'Chosen By Merchant',
      type: 'asset',
      is_active: true,
    });
    await agent
      .patch(`/v1/bank-accounts/${target.id}`)
      .set(h(ws))
      .send({ chart_account_id: custom.id })
      .expect(200);

    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    const after = await BankAccount.findByPk(target.id);
    expect(after.chart_account_id).toBe(custom.id);
  });

  test('enqueues the initial 90-day sync', async () => {
    const { agent, ws } = await setup();
    await connect(agent, ws);

    const jobs = await bankSyncQueue.getJobs(['waiting', 'delayed', 'active', 'completed']);
    const mine = jobs.filter((j) => j.data?.workspace_id === ws.id);
    expect(mine).toHaveLength(1);
    expect(mine[0].data).toMatchObject({ provider: 'basiq', mode: 'initial' });
  });

  test('404s when there is no pending connection to finalise', async () => {
    const { agent, ws } = await setup();
    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(404);
  });
});

describe('token handling (6.2 acceptance criteria)', () => {
  test('the server token is encrypted at rest and never returned or exposed', async () => {
    const { agent, ws } = await setup();
    setBasiqFixtures({ accounts: ACCOUNTS, serverToken: SERVER_TOKEN });
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    const finalise = await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    // At rest: versioned ciphertext, not the plaintext.
    const row = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    expect(row.token_encrypted).toMatch(/^v1\./);
    expect(row.token_encrypted).not.toContain(SERVER_TOKEN);
    expect(decryptField(row.token_encrypted, ws.id)).toBe(SERVER_TOKEN);
    expect(row.token_last4).toBe('9911');

    // In transit: no response anywhere carries the token.
    expect(JSON.stringify(finalise.body)).not.toContain(SERVER_TOKEN);
    const connections = await agent.get('/v1/banking/connections').set(h(ws)).expect(200);
    expect(JSON.stringify(connections.body)).not.toContain(SERVER_TOKEN);
    expect(connections.body.data[0]).toMatchObject({ has_token: true, token_masked: '9911' });
    expect(connections.body.data[0].token_encrypted).toBeUndefined();

    const overview = await agent.get('/v1/banking').set(h(ws)).expect(200);
    expect(JSON.stringify(overview.body)).not.toContain(SERVER_TOKEN);
  });

  test("another workspace's key cannot read the token", async () => {
    const { agent, ws } = await setup();
    setBasiqFixtures({ accounts: ACCOUNTS, serverToken: SERVER_TOKEN });
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    const row = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    const { agent: other } = await createUser();
    const otherWs = await createWorkspace(other);
    expect(() => decryptField(row.token_encrypted, otherWs.id)).toThrow();
  });
});

describe('disconnect', () => {
  test('revokes the connection, drops the token and deactivates its feeds', async () => {
    const { agent, ws } = await setup();
    setBasiqFixtures({ accounts: ACCOUNTS, serverToken: SERVER_TOKEN });
    await agent.post('/v1/banking/basiq/connect-init').set(h(ws)).send({}).expect(201);
    const finalise = await agent.post('/v1/banking/basiq/connect-finalise').set(h(ws)).send({}).expect(200);

    await agent.delete(`/v1/banking/connections/${finalise.body.data.connection_id}`).set(h(ws)).expect(200);

    const conn = await BasiqConnection.findOne({ where: { workspace_id: ws.id } });
    expect(conn.status).toBe('revoked');
    expect(conn.token_encrypted).toBeNull();

    // Feeds survive (their transactions and journals must stay intact) but stop.
    const feeds = await BankAccount.findAll({ where: { workspace_id: ws.id } });
    expect(feeds).toHaveLength(2);
    expect(feeds.every((f) => f.is_active === false)).toBe(true);
  });
});

describe('plaid behind the feature flag (6.6)', () => {
  test('connect-init 503s while PLAID_ENABLED is false', async () => {
    const { agent, ws } = await setup();
    const res = await agent.post('/v1/banking/plaid/connect-init').set(h(ws)).send({}).expect(503);
    expect(res.body.error.code).toBe('plaid_disabled');
    expect(await PlaidConnection.count()).toBe(0);
  });

  test('the overview advertises that Plaid is off so the UI can hide it', async () => {
    const { agent, ws } = await setup();
    const res = await agent.get('/v1/banking').set(h(ws)).expect(200);
    expect(res.body.data.plaid_enabled).toBe(false);
    expect(res.body.data.basiq_configured).toBe(true);
  });
});
