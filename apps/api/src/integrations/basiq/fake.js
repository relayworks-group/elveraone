/**
 * In-memory Basiq client with the same surface as the real one.
 *
 * Selected automatically when NODE_ENV=test (see index.js), mirroring how
 * integrations/email and integrations/sms force their noop adapters. That is
 * deliberate belt-and-braces: the suite cannot reach the network even if a
 * developer's .env carries a real BASIQ_API_KEY.
 *
 * Tests load fixtures with `setBasiqFixtures({ accounts, transactions })` and
 * can assert against `fake.calls`.
 */

const DEFAULTS = {
  user: { id: 'basiq-user-1' },
  // Same shape the real client returns: the hosted Consent UI with a
  // CLIENT_ACCESS token on the query string.
  authLink: {
    url: 'https://consent.basiq.io/home?token=fake-client-token&action=connect',
    id: null,
    expires_at: null,
  },
  serverToken: 'server-token-fixture',
  connections: [{ id: 'conn-1', institution: { name: 'Hooli Bank' } }],
  accounts: [],
  transactions: [],
};

let fixtures = { ...DEFAULTS };
const calls = [];

/** Replace some or all fixtures. Unspecified keys keep their defaults. */
export function setBasiqFixtures(next = {}) {
  fixtures = { ...DEFAULTS, ...next };
  calls.length = 0;
}

export function resetBasiqFixtures() {
  fixtures = { ...DEFAULTS };
  calls.length = 0;
}

export function basiqCalls() {
  return calls;
}

// A fixture may be an Error, in which case the method throws it — that is how
// tests drive the retryable / non-retryable branches of the sync worker.
function resolve(value) {
  if (value instanceof Error) throw value;
  return value;
}

export function createFakeBasiqClient() {
  return {
    async getServerToken() {
      calls.push({ method: 'getServerToken' });
      return resolve(fixtures.serverToken);
    },
    async createUser(args) {
      calls.push({ method: 'createUser', args });
      return resolve(fixtures.user);
    },
    async createAuthLink(userId, opts) {
      calls.push({ method: 'createAuthLink', userId, opts });
      return resolve(fixtures.authLink);
    },
    async listConnections(userId) {
      calls.push({ method: 'listConnections', userId });
      return resolve(fixtures.connections);
    },
    async listAccounts(userId) {
      calls.push({ method: 'listAccounts', userId });
      return resolve(fixtures.accounts);
    },
    async listTransactions(userId, opts) {
      calls.push({ method: 'listTransactions', userId, opts });
      return resolve(fixtures.transactions);
    },
    async refreshConnections(userId) {
      calls.push({ method: 'refreshConnections', userId });
      return { ok: true };
    },
  };
}
