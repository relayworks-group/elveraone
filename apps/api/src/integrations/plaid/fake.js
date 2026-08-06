/**
 * In-memory Plaid client, selected automatically under NODE_ENV=test — the same
 * belt-and-braces as the Basiq fake, so the suite cannot reach the network.
 */

const DEFAULTS = {
  linkToken: { link_token: 'link-sandbox-1', expiration: null },
  exchange: { access_token: 'access-sandbox-1', item_id: 'item-1' },
  accounts: [],
  sync: { items: [], next_cursor: 'cursor-1' },
};

let fixtures = { ...DEFAULTS };
const calls = [];

export function setPlaidFixtures(next = {}) {
  fixtures = { ...DEFAULTS, ...next };
  calls.length = 0;
}

export function resetPlaidFixtures() {
  fixtures = { ...DEFAULTS };
  calls.length = 0;
}

export function plaidCalls() {
  return calls;
}

function resolve(value) {
  if (value instanceof Error) throw value;
  return value;
}

export function createFakePlaidClient() {
  return {
    async createLinkToken(args) {
      calls.push({ method: 'createLinkToken', args });
      return resolve(fixtures.linkToken);
    },
    async exchangePublicToken(publicToken) {
      calls.push({ method: 'exchangePublicToken', publicToken });
      return resolve(fixtures.exchange);
    },
    async listAccounts(accessToken) {
      calls.push({ method: 'listAccounts', accessToken });
      return resolve(fixtures.accounts);
    },
    async syncTransactions(accessToken, opts) {
      calls.push({ method: 'syncTransactions', accessToken, opts });
      return resolve(fixtures.sync);
    },
    async removeItem(accessToken) {
      calls.push({ method: 'removeItem', accessToken });
      return { ok: true };
    },
  };
}
