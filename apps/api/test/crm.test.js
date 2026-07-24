/**
 * CRM & Marketing (EPIC 7) integration tests. Exercises the real HTTP layer
 * via supertest against MySQL + Redis (mocking the DB is prohibited).
 *
 * Requires `docker compose -f infra/docker-compose.yml up -d` and migrations
 * applied against elvera_test:  DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, createUser, createWorkspace, resetDb } from './helpers.js';
import { signUnsubscribeToken } from '../src/modules/campaign/unsubscribe.service.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await closeConnections();
});

// Small helper: create a customer in a workspace.
async function addCustomer(agent, wsId, body) {
  const res = await agent.post('/v1/customers').set('X-Workspace-Id', wsId).send(body).expect(201);
  return res.body.data;
}

describe('Customers CRUD + tenancy', () => {
  test('a customer is created, listed, and isolated to its workspace', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent, { business_name: 'Alice Co' });
    const wsB = await createWorkspace(bob.agent, { business_name: 'Bob Co' });

    await addCustomer(alice.agent, wsA.id, { name: 'Alice Customer', email: 'ac@example.com' });
    await addCustomer(bob.agent, wsB.id, { name: 'Bob Customer', email: 'bc@example.com' });

    const aList = await alice.agent.get('/v1/customers').set('X-Workspace-Id', wsA.id).expect(200);
    const aNames = aList.body.data.map((c) => c.name);
    expect(aNames).toContain('Alice Customer');
    expect(aNames).not.toContain('Bob Customer');
  });

  test('a user cannot read a customer from a workspace they do not belong to', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await createWorkspace(bob.agent);

    const c = await addCustomer(alice.agent, wsA.id, { name: 'Secret', email: 's@example.com' });
    const res = await bob.agent.get(`/v1/customers/${c.id}`).set('X-Workspace-Id', wsA.id);
    expect([403, 404]).toContain(res.status);
  });

  test('duplicate email within a workspace is rejected with 409', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await addCustomer(alice.agent, wsA.id, { email: 'dupe@example.com', name: 'One' });
    const res = await alice.agent
      .post('/v1/customers')
      .set('X-Workspace-Id', wsA.id)
      .send({ email: 'dupe@example.com', name: 'Two' });
    expect(res.status).toBe(409);
  });

  test('soft-deleted customers disappear from the listing', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const c = await addCustomer(alice.agent, wsA.id, { name: 'Goes Away', email: 'g@example.com' });
    await alice.agent.delete(`/v1/customers/${c.id}`).set('X-Workspace-Id', wsA.id).expect(200);
    const list = await alice.agent.get('/v1/customers').set('X-Workspace-Id', wsA.id).expect(200);
    expect(list.body.data.map((x) => x.name)).not.toContain('Goes Away');
  });
});

describe('Customer interactions', () => {
  test('interactions are logged and listed for the owning workspace only', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const c = await addCustomer(alice.agent, wsA.id, { name: 'Chatty', email: 'c@example.com' });

    await alice.agent
      .post(`/v1/customers/${c.id}/interactions`)
      .set('X-Workspace-Id', wsA.id)
      .send({ type: 'note', body: 'Called about an order' })
      .expect(201);

    const list = await alice.agent
      .get(`/v1/customers/${c.id}/interactions`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(list.body.data.length).toBe(1);
    expect(list.body.data[0].body).toBe('Called about an order');
  });

  test('cannot log an interaction against another workspace customer', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const wsB = await createWorkspace(bob.agent);
    const c = await addCustomer(alice.agent, wsA.id, { name: 'A', email: 'a@example.com' });

    // Bob, in his own workspace, cannot see Alice's customer id → 404.
    const res = await bob.agent
      .post(`/v1/customers/${c.id}/interactions`)
      .set('X-Workspace-Id', wsB.id)
      .send({ type: 'note', body: 'nope' });
    expect(res.status).toBe(404);
  });
});

describe('Customer segments', () => {
  test('a dynamic segment resolves members by criteria', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await addCustomer(alice.agent, wsA.id, { name: 'VIP', email: 'vip@example.com', tags: ['vip'] });
    await addCustomer(alice.agent, wsA.id, {
      name: 'Regular',
      email: 'reg@example.com',
      tags: ['newsletter'],
    });

    const seg = await alice.agent
      .post('/v1/customer-segments')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'VIPs', kind: 'dynamic', criteria: { tags_any: ['vip'] } })
      .expect(201);

    const preview = await alice.agent
      .get(`/v1/customer-segments/${seg.body.data.id}/preview`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(preview.body.data.count).toBe(1);

    const filtered = await alice.agent
      .get(`/v1/customers?segment_id=${seg.body.data.id}`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(filtered.body.data.map((c) => c.name)).toEqual(['VIP']);
  });

  test('a static segment tracks hand-picked members', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const c = await addCustomer(alice.agent, wsA.id, { name: 'Picked', email: 'p@example.com' });

    const seg = await alice.agent
      .post('/v1/customer-segments')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'Manual', kind: 'static' })
      .expect(201);

    await alice.agent
      .post(`/v1/customer-segments/${seg.body.data.id}/members`)
      .set('X-Workspace-Id', wsA.id)
      .send({ customer_ids: [c.id] })
      .expect(201);

    const members = await alice.agent
      .get(`/v1/customer-segments/${seg.body.data.id}/members`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(members.body.data.map((m) => m.id)).toContain(c.id);
  });
});

describe('Campaigns: create, send, results', () => {
  test('an email campaign sends to emailable customers and records send rows', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await addCustomer(alice.agent, wsA.id, { name: 'One', email: 'one@example.com' });
    await addCustomer(alice.agent, wsA.id, { name: 'Two', email: 'two@example.com' });
    await addCustomer(alice.agent, wsA.id, { name: 'NoEmail', phone: '+61400000000' });

    const created = await alice.agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'Hello', channel: 'email', subject: 'Hi {{name}}', body: 'Hi {{name}}, welcome!' })
      .expect(201);
    const id = created.body.data.id;

    // In the test env the fan-out runs inline (noop email transport).
    const sent = await alice.agent
      .post(`/v1/campaigns/${id}/send`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);
    expect(sent.body.data.status).toBe('sent');
    expect(sent.body.data.recipients_count).toBe(3);
    expect(sent.body.data.sent_count).toBe(2); // the no-email customer is skipped

    const sends = await alice.agent
      .get(`/v1/campaigns/${id}/sends`)
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    const statuses = sends.body.data.map((s) => s.status).sort();
    expect(statuses).toEqual(['sent', 'sent', 'skipped']);

    // Re-sending an already-sent campaign is rejected (no double send).
    const resend = await alice.agent.post(`/v1/campaigns/${id}/send`).set('X-Workspace-Id', wsA.id).send({});
    expect(resend.status).toBe(409);
  });

  test('campaigns are isolated per workspace', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const wsB = await createWorkspace(bob.agent);
    await alice.agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'A blast', channel: 'sms', body: 'hi' })
      .expect(201);

    const bList = await bob.agent.get('/v1/campaigns').set('X-Workspace-Id', wsB.id).expect(200);
    expect(bList.body.data.map((c) => c.name)).not.toContain('A blast');
  });
});

describe('Public unsubscribe', () => {
  test('a signed token opts a customer out and the campaign then skips them', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    const c = await addCustomer(alice.agent, wsA.id, { name: 'Bye', email: 'bye@example.com' });

    const token = signUnsubscribeToken({ customer_id: c.id, workspace_id: wsA.id, channel: 'email' });

    // Public endpoint — no auth headers.
    const unsub = await alice.agent
      .get(`/v1/public/unsubscribe?token=${encodeURIComponent(token)}`)
      .expect(200);
    expect(unsub.body.data.unsubscribed).toBe(true);

    const reloaded = await alice.agent.get(`/v1/customers/${c.id}`).set('X-Workspace-Id', wsA.id).expect(200);
    expect(reloaded.body.data.unsubscribed_at).toBeTruthy();

    // A campaign to this sole customer now sends to nobody.
    const created = await alice.agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'After unsub', channel: 'email', subject: 'Hi', body: 'Hi' })
      .expect(201);
    const sent = await alice.agent
      .post(`/v1/campaigns/${created.body.data.id}/send`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);
    expect(sent.body.data.sent_count).toBe(0);
  });

  test('an invalid unsubscribe token is rejected', async () => {
    const alice = await createUser();
    await createWorkspace(alice.agent);
    const res = await alice.agent.get('/v1/public/unsubscribe?token=not-a-real-token');
    expect(res.status).toBe(422);
  });
});
