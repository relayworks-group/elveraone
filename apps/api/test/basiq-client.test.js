/**
 * Basiq HTTP client (Jira 6.3–6.5) — pure unit test, no DB, no network.
 *
 * `fetchImpl` is injected, so this covers the parts that are invisible from an
 * integration test: server-token caching, absolute-URL pagination, the page cap,
 * and — most importantly — the status → { code, retryable } mapping that decides
 * whether the sync worker retries a job or gives up and revokes the connection.
 */
import { createBasiqClient } from '../src/integrations/basiq/client.js';
import { mapBasiqTransaction, basiqExternalId } from '../src/integrations/basiq/mappers.js';

const API = 'https://au-api.test';

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
}

const TOKEN_BODY = { access_token: 'tok-1', expires_in: 3600 };

/**
 * Build a fetch stub from a list of handlers. Each handler sees (url, options)
 * and returns a response or null to decline. Every call is recorded.
 */
function stubFetch(handlers) {
  const calls = [];
  const impl = async (url, options) => {
    calls.push({ url, options });
    for (const handler of handlers) {
      const res = handler(url, options, calls);
      if (res) return res;
    }
    throw new Error(`unstubbed request: ${url}`);
  };
  impl.calls = calls;
  return impl;
}

const tokenHandler = (url) => (url.endsWith('/token') ? jsonResponse(TOKEN_BODY) : null);

function client(fetchImpl, now) {
  return createBasiqClient({ apiKey: 'key', apiUrl: API, fetchImpl, ...(now ? { now } : {}) });
}

describe('server token', () => {
  test('is fetched once and reused across requests', async () => {
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) => (url.includes('/accounts') ? jsonResponse({ data: [] }) : null),
    ]);
    const c = client(fetchImpl);

    await c.listAccounts('u1');
    await c.listAccounts('u1');

    expect(fetchImpl.calls.filter((c2) => c2.url.endsWith('/token'))).toHaveLength(1);
  });

  test('is re-fetched once it expires', async () => {
    let clock = 0;
    const fetchImpl = stubFetch([
      (url) => (url.endsWith('/token') ? jsonResponse({ access_token: 'tok', expires_in: 60 }) : null),
      (url) => (url.includes('/accounts') ? jsonResponse({ data: [] }) : null),
    ]);
    const c = client(fetchImpl, () => clock);

    await c.listAccounts('u1');
    clock += 61_000; // past the 60s TTL
    await c.listAccounts('u1');

    expect(fetchImpl.calls.filter((c2) => c2.url.endsWith('/token'))).toHaveLength(2);
  });

  test('is form-encoded, Basic-authed, and scoped SERVER_ACCESS', async () => {
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) => (url.includes('/accounts') ? jsonResponse({ data: [] }) : null),
    ]);
    await client(fetchImpl).listAccounts('u1');

    const tokenCall = fetchImpl.calls.find((c2) => c2.url.endsWith('/token'));
    expect(tokenCall.options.method).toBe('POST');
    expect(tokenCall.options.headers.Authorization).toBe('Basic key');
    expect(tokenCall.options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(tokenCall.options.body).toBe('scope=SERVER_ACCESS');
  });

  test('a token response without access_token is a non-retryable failure', async () => {
    const fetchImpl = stubFetch([(url) => (url.endsWith('/token') ? jsonResponse({}) : null)]);
    await expect(client(fetchImpl).listAccounts('u1')).rejects.toMatchObject({
      code: 'basiq_bad_request',
      retryable: false,
    });
  });
});

describe('requests', () => {
  test('every call carries basiq-version 3.0 and a bearer token', async () => {
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) => (url.includes('/accounts') ? jsonResponse({ data: [] }) : null),
    ]);
    await client(fetchImpl).listAccounts('u1');

    for (const call of fetchImpl.calls) {
      expect(call.options.headers['basiq-version']).toBe('3.0');
    }
    const accountsCall = fetchImpl.calls.find((c2) => c2.url.includes('/accounts'));
    expect(accountsCall.options.headers.Authorization).toBe('Bearer tok-1');
  });

  /**
   * Basiq has NO auth-link resource — an early implementation invented a
   * POST /users/:id/auth_links endpoint and every consent attempt 403'd. The
   * hosted Consent UI is authorised by a CLIENT_ACCESS token bound to one user,
   * passed as a query parameter. These tests pin that shape.
   */
  test('createAuthLink mints a CLIENT_ACCESS token scoped to the user', async () => {
    const fetchImpl = stubFetch([tokenHandler]);
    await client(fetchImpl).createAuthLink('user-123');

    const tokenCalls = fetchImpl.calls.filter((c) => c.url.endsWith('/token'));
    expect(tokenCalls).toHaveLength(1);
    expect(tokenCalls[0].options.body).toBe('scope=CLIENT_ACCESS&userId=user-123');
  });

  test('createAuthLink builds a consent URL carrying that token', async () => {
    const fetchImpl = stubFetch([tokenHandler]);
    const link = await client(fetchImpl).createAuthLink('u1');

    const url = new URL(link.url);
    expect(url.origin).toBe('https://consent.basiq.io');
    expect(url.pathname).toBe('/home');
    expect(url.searchParams.get('token')).toBe('tok-1');
    expect(url.searchParams.get('action')).toBe('connect');
    expect(link.expires_at).toBeTruthy();
  });

  test('createAuthLink never hits an auth_links endpoint', async () => {
    const fetchImpl = stubFetch([tokenHandler]);
    await client(fetchImpl).createAuthLink('u1');
    expect(fetchImpl.calls.some((c) => c.url.includes('auth_links'))).toBe(false);
  });

  test('the consent host is configurable for a sandbox override', async () => {
    const fetchImpl = stubFetch([tokenHandler]);
    const c = createBasiqClient({
      apiKey: 'key',
      apiUrl: API,
      consentUrl: 'https://consent.sandbox.test',
      fetchImpl,
    });
    expect(new URL((await c.createAuthLink('u1')).url).origin).toBe('https://consent.sandbox.test');
  });

  test('a rejected CLIENT_ACCESS token surfaces as an auth failure', async () => {
    const fetchImpl = stubFetch([
      (url) => (url.endsWith('/token') ? jsonResponse({ detail: 'nope' }, 403) : null),
    ]);
    await expect(client(fetchImpl).createAuthLink('u1')).rejects.toMatchObject({
      code: 'basiq_auth_failed',
    });
  });

  test('listTransactions filters on postDate', async () => {
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) => (url.includes('/transactions') ? jsonResponse({ data: [] }) : null),
    ]);
    await client(fetchImpl).listTransactions('u1', { since: new Date('2026-05-08T00:00:00Z') });

    const call = fetchImpl.calls.find((c2) => c2.url.includes('/transactions'));
    expect(decodeURIComponent(call.url)).toContain("transaction.postDate.gteq('2026-05-08')");
  });
});

describe('pagination', () => {
  test('follows links.next, which Basiq returns as an absolute URL', async () => {
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) => {
        if (!url.includes('/transactions')) return null;
        if (url.includes('page=2')) return jsonResponse({ data: [{ id: 't3' }] });
        return jsonResponse({
          data: [{ id: 't1' }, { id: 't2' }],
          links: { next: 'https://au-api.test/users/u1/transactions?page=2' },
        });
      },
    ]);

    const rows = await client(fetchImpl).listTransactions('u1');
    expect(rows.map((r) => r.id)).toEqual(['t1', 't2', 't3']);

    // The absolute next URL must be used verbatim — not concatenated onto base.
    const page2 = fetchImpl.calls.find((c2) => c2.url.includes('page=2'));
    expect(page2.url).toBe('https://au-api.test/users/u1/transactions?page=2');
  });

  test('stops at the page cap instead of cycling forever', async () => {
    // A next link that always points at itself — a malformed cursor.
    const fetchImpl = stubFetch([
      tokenHandler,
      (url) =>
        url.includes('/transactions')
          ? jsonResponse({
              data: [{ id: 'loop' }],
              links: { next: 'https://au-api.test/users/u1/transactions?loop=1' },
            })
          : null,
    ]);

    const rows = await client(fetchImpl).listTransactions('u1');
    expect(rows).toHaveLength(50); // MAX_PAGES
  });
});

describe('error mapping', () => {
  const cases = [
    { status: 401, path: 'token', code: 'basiq_auth_failed', retryable: false },
    // Basiq answers a bad API key with 404 + "Unable to authenticate", not 401.
    // Observed against the live sandbox. Mapping this to the generic 404 branch
    // told merchants their bank consent had expired when the actual fix was a
    // corrected BASIQ_API_KEY.
    { status: 404, path: 'token', code: 'basiq_auth_failed', retryable: false },
    { status: 403, path: 'token', code: 'basiq_auth_failed', retryable: false },
    { status: 400, path: 'token', code: 'basiq_auth_failed', retryable: false },
    { status: 401, path: 'accounts', code: 'basiq_consent_revoked', retryable: false },
    { status: 403, path: 'accounts', code: 'basiq_consent_revoked', retryable: false },
    { status: 404, path: 'accounts', code: 'basiq_connection_missing', retryable: false },
    { status: 400, path: 'accounts', code: 'basiq_bad_request', retryable: false },
    { status: 422, path: 'accounts', code: 'basiq_bad_request', retryable: false },
    { status: 429, path: 'accounts', code: 'basiq_rate_limited', retryable: true },
    { status: 500, path: 'accounts', code: 'basiq_unavailable', retryable: true },
    { status: 503, path: 'accounts', code: 'basiq_unavailable', retryable: true },
  ];

  test.each(cases)('$status on $path → $code (retryable: $retryable)', async (c) => {
    const failing = c.path === 'token';
    const fetchImpl = stubFetch([
      (url) =>
        url.endsWith('/token')
          ? failing
            ? jsonResponse({ detail: 'nope' }, c.status)
            : jsonResponse(TOKEN_BODY)
          : null,
      (url) => (url.includes('/accounts') ? jsonResponse({ detail: 'nope' }, c.status) : null),
    ]);

    await expect(client(fetchImpl).listAccounts('u1')).rejects.toMatchObject({
      code: c.code,
      retryable: c.retryable,
      status: c.status,
    });
  });

  test('a transient failure on /token still retries', async () => {
    // The key may be fine and Basiq merely down — those must not be written off
    // as a bad credential and marked unrecoverable.
    for (const status of [429, 500, 503]) {
      const fetchImpl = stubFetch([
        (url) => (url.endsWith('/token') ? jsonResponse({ detail: 'later' }, status) : null),
      ]);
      await expect(client(fetchImpl).listAccounts('u1')).rejects.toMatchObject({
        code: 'basiq_auth_failed',
        retryable: true,
      });
    }
  });

  test('a network failure is retryable', async () => {
    const fetchImpl = async () => {
      throw new Error('ECONNRESET');
    };
    await expect(client(fetchImpl).listAccounts('u1')).rejects.toMatchObject({
      code: 'basiq_unavailable',
      retryable: true,
    });
  });

  test('a timeout is retryable', async () => {
    const fetchImpl = async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    };
    await expect(client(fetchImpl).listAccounts('u1')).rejects.toMatchObject({
      code: 'basiq_unavailable',
      retryable: true,
    });
  });
});

describe('transaction mapping', () => {
  test('passes Basiq signs through unchanged (negative = money out)', () => {
    expect(mapBasiqTransaction({ id: 't1', amount: '-84.50', postDate: '2026-08-01' }).amount).toBe(-84.5);
    expect(mapBasiqTransaction({ id: 't2', amount: '1250.00', postDate: '2026-08-01' }).amount).toBe(1250);
  });

  test('synthesises a deterministic external_id when the provider omits one', () => {
    const raw = { account: 'a1', postDate: '2026-08-01', amount: '-10.00', description: 'EFTPOS' };
    const first = basiqExternalId(raw);
    expect(first).toMatch(/^sha1:/);
    // Same line, same id — otherwise every re-sync would duplicate the row.
    expect(basiqExternalId({ ...raw })).toBe(first);
    expect(basiqExternalId({ ...raw, amount: '-11.00' })).not.toBe(first);
  });

  test('prefers the provider id when present', () => {
    expect(basiqExternalId({ id: 'tx-99', amount: '1' })).toBe('tx-99');
  });
});
