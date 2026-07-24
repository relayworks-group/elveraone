/**
 * Multi-tenancy isolation tests — CLAUDE.md security item #10.
 *
 * For every list-style endpoint, we set up two workspaces (A and B) each
 * with their own owner, and verify that:
 *   1. Reading the list from workspace A only returns A's rows.
 *   2. Reading the list from workspace B only returns B's rows.
 *   3. Attempting to read with a workspace id you don't belong to is
 *      rejected at the middleware layer (403/404).
 *
 * Requires `docker compose -f infra/docker-compose.yml up -d` (MySQL +
 * Redis) and migrations applied against the `elvera_test` database:
 *   DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, createUser, createWorkspace, resetDb } from './helpers.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await closeConnections();
});

describe('Multi-tenancy isolation', () => {
  describe('GET /workspaces/members', () => {
    test('users only see members of the workspace they pass in X-Workspace-Id', async () => {
      const alice = await createUser({ name: 'Alice' });
      const bob = await createUser({ name: 'Bob' });
      const wsA = await createWorkspace(alice.agent, { business_name: 'Alice Co' });
      const wsB = await createWorkspace(bob.agent, { business_name: 'Bob Co' });

      const aRes = await alice.agent.get('/v1/workspaces/members').set('X-Workspace-Id', wsA.id).expect(200);

      const bRes = await bob.agent.get('/v1/workspaces/members').set('X-Workspace-Id', wsB.id).expect(200);

      // Alice's listing must only contain Alice; same for Bob.
      const aEmails = aRes.body.data.map((m) => m.user?.email);
      const bEmails = bRes.body.data.map((m) => m.user?.email);

      expect(aEmails).toContain(alice.email);
      expect(aEmails).not.toContain(bob.email);
      expect(bEmails).toContain(bob.email);
      expect(bEmails).not.toContain(alice.email);
    });

    test('a user cannot read members of a workspace they do not belong to', async () => {
      const alice = await createUser({ name: 'Alice' });
      const bob = await createUser({ name: 'Bob' });
      const wsA = await createWorkspace(alice.agent);
      await createWorkspace(bob.agent);

      // Bob attempts to read Alice's workspace by spoofing X-Workspace-Id.
      const res = await bob.agent.get('/v1/workspaces/members').set('X-Workspace-Id', wsA.id);

      expect([403, 404]).toContain(res.status);
    });
  });

  describe('GET /workspaces/invites', () => {
    test("listing returns only this workspace's pending invites", async () => {
      const alice = await createUser();
      const bob = await createUser();
      const wsA = await createWorkspace(alice.agent);
      const wsB = await createWorkspace(bob.agent);

      // Each owner invites a unique email.
      await alice.agent
        .post('/v1/workspaces/members/invite')
        .set('X-Workspace-Id', wsA.id)
        .send({ email: 'invitee-a@example.com', role: 'member' })
        .expect(201);

      await bob.agent
        .post('/v1/workspaces/members/invite')
        .set('X-Workspace-Id', wsB.id)
        .send({ email: 'invitee-b@example.com', role: 'member' })
        .expect(201);

      const aRes = await alice.agent.get('/v1/workspaces/invites').set('X-Workspace-Id', wsA.id).expect(200);

      const aEmails = aRes.body.data.map((i) => i.email);
      expect(aEmails).toContain('invitee-a@example.com');
      expect(aEmails).not.toContain('invitee-b@example.com');
    });
  });

  describe('GET /workspaces', () => {
    test("user-scoped workspaces list never includes other users' workspaces", async () => {
      const alice = await createUser();
      const bob = await createUser();
      await createWorkspace(alice.agent, { business_name: 'Alice Co' });
      await createWorkspace(bob.agent, { business_name: 'Bob Co' });

      const aRes = await alice.agent.get('/v1/workspaces').expect(200);
      const aNames = aRes.body.data.map((w) => w.name);
      expect(aNames).toContain('Alice Co');
      expect(aNames).not.toContain('Bob Co');
    });
  });

  describe('GET /workspaces/business-settings', () => {
    test("settings are scoped — Bob cannot read Alice's business-settings", async () => {
      const alice = await createUser();
      const bob = await createUser();
      const wsA = await createWorkspace(alice.agent, { business_name: 'Alice Co' });
      await createWorkspace(bob.agent);

      const res = await bob.agent.get('/v1/workspaces/business-settings').set('X-Workspace-Id', wsA.id);

      expect([403, 404]).toContain(res.status);
    });
  });

  describe('GET /auth/sessions', () => {
    test("user only sees their own sessions, never another user's", async () => {
      const alice = await createUser();
      const bob = await createUser();
      await createWorkspace(alice.agent);
      await createWorkspace(bob.agent);

      const aRes = await alice.agent.get('/v1/auth/sessions').expect(200);
      const bRes = await bob.agent.get('/v1/auth/sessions').expect(200);

      // Each user has exactly one session (their login) — they should not
      // appear in each other's session list.
      expect(aRes.body.data.length).toBeGreaterThanOrEqual(1);
      expect(bRes.body.data.length).toBeGreaterThanOrEqual(1);
      const aIds = aRes.body.data.map((s) => s.id);
      const bIds = bRes.body.data.map((s) => s.id);
      for (const id of aIds) expect(bIds).not.toContain(id);
    });
  });

  describe('GET /products', () => {
    test('product listing returns only this workspace’s products', async () => {
      const alice = await createUser();
      const bob = await createUser();
      const wsA = await createWorkspace(alice.agent);
      const wsB = await createWorkspace(bob.agent);

      await alice.agent
        .post('/v1/products')
        .set('X-Workspace-Id', wsA.id)
        .send({ name: 'Alice Widget', price: 19.99 })
        .expect(201);

      await bob.agent
        .post('/v1/products')
        .set('X-Workspace-Id', wsB.id)
        .send({ name: 'Bob Gadget', price: 29.99 })
        .expect(201);

      const aRes = await alice.agent.get('/v1/products').set('X-Workspace-Id', wsA.id).expect(200);
      const aNames = aRes.body.data.map((p) => p.name);
      expect(aNames).toContain('Alice Widget');
      expect(aNames).not.toContain('Bob Gadget');
    });

    test('a user cannot read a product by id from a workspace they do not belong to', async () => {
      const alice = await createUser();
      const bob = await createUser();
      const wsA = await createWorkspace(alice.agent);
      await createWorkspace(bob.agent);

      const created = await alice.agent
        .post('/v1/products')
        .set('X-Workspace-Id', wsA.id)
        .send({ name: 'Secret Sauce', price: 9.99 })
        .expect(201);

      // Bob spoofs Alice's workspace id — authorize middleware should reject.
      const res = await bob.agent.get(`/v1/products/${created.body.data.id}`).set('X-Workspace-Id', wsA.id);

      expect([403, 404]).toContain(res.status);
    });

    test('soft-delete: deleted products do not appear in listings', async () => {
      const alice = await createUser();
      const wsA = await createWorkspace(alice.agent);

      const created = await alice.agent
        .post('/v1/products')
        .set('X-Workspace-Id', wsA.id)
        .send({ name: 'Goes Away', price: 1.0 })
        .expect(201);

      await alice.agent
        .delete(`/v1/products/${created.body.data.id}`)
        .set('X-Workspace-Id', wsA.id)
        .expect(200);

      const listed = await alice.agent.get('/v1/products').set('X-Workspace-Id', wsA.id).expect(200);
      const names = listed.body.data.map((p) => p.name);
      expect(names).not.toContain('Goes Away');
    });
  });
});
