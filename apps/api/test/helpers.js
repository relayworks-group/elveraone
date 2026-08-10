/**
 * Test helpers — bring up a fresh Express app per test file, register
 * users, log them in, and grab their authenticated cookie jar. Tests
 * exercise the real HTTP layer via supertest, hitting the real DB and
 * Redis. Multi-tenancy isolation has to be verified end-to-end; mocking
 * the database is explicitly prohibited by CLAUDE.md.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { redis } from '../src/lib/redis.js';

/**
 * Truncate all tenant-scoped tables. Call from beforeEach to give each
 * test a clean slate without re-running migrations.
 */
export async function resetDb() {
  // FK-aware truncation order: children first.
  // Order matters — child rows before parents. Accounting tables
  // truncate first so each posting test starts with an empty ledger.
  const tables = [
    // Sales chain first — invoice_payments / invoices carry FKs to accounts
    // and orders, so they must go before `accounts` and `orders` below, or a
    // suite that leaves an order/invoice behind blocks the next suite's
    // `DELETE FROM accounts` with a foreign-key violation.
    'invoice_payments',
    'invoice_events',
    'invoice_items',
    'invoices',
    'order_items',
    'orders',
    // Banking (Jira 6.x) before the ledger: imported_transactions FKs journals
    // and accounts, reconciliation_rules FKs accounts, and bank_accounts FKs
    // accounts with ON DELETE RESTRICT — so a missing entry here surfaces as a
    // foreign-key violation in an unrelated suite's `DELETE FROM accounts`.
    'imported_transactions',
    'reconciliation_rules',
    'bank_accounts',
    'basiq_connections',
    'plaid_connections',
    'journal_entries',
    'journals',
    'accounts',
    'products',
    'workspace_invites',
    'workspace_members',
    'business_settings',
    'store_settings',
    'workspaces',
    'users',
  ];
  for (const t of tables) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  // Flush Redis sessions so refresh tokens don't leak across tests.
  await redis.flushdb();
}

export async function closeConnections() {
  await sequelize.close();
  await redis.quit();
}

let userCounter = 0;

/**
 * Register + verify a user, log them in, and return:
 *   - `agent`: a supertest agent with the auth cookies set
 *   - `user`: { id, email, name } as returned by /auth/me
 *   - `email`, `password`: the credentials in case the test needs them
 */
export async function createUser({ email, password = 'P@ssw0rd-test', name } = {}) {
  userCounter += 1;
  const finalEmail = email || `test-user-${Date.now()}-${userCounter}@example.com`;
  const finalName = name || `Test User ${userCounter}`;

  await request(app)
    .post('/v1/auth/register')
    .send({ email: finalEmail, password, name: finalName })
    .expect(201);

  // Mark the user as verified directly so login works without an email round-trip.
  await sequelize.query('UPDATE users SET email_verified_at = NOW() WHERE email = ?', {
    replacements: [finalEmail],
  });

  const agent = request.agent(app);
  const loginRes = await agent.post('/v1/auth/login').send({ email: finalEmail, password }).expect(200);

  return {
    agent,
    user: loginRes.body.data.user,
    email: finalEmail,
    password,
  };
}

/**
 * Create a workspace for the given authenticated agent. Returns the
 * workspace payload from POST /workspaces.
 */
export async function createWorkspace(agent, overrides = {}) {
  const res = await agent
    .post('/v1/workspaces')
    .send({
      business_name: `WS ${Date.now()}`,
      currency: 'AUD',
      timezone: 'Australia/Sydney',
      accounting_basis: 'accrual',
      is_gst_registered: true,
      has_staff: false,
      ...overrides,
    })
    .expect(201);
  return res.body.data;
}
