import { logger } from '../../lib/logger.js';

/**
 * Basiq REST client (Jira 6.3–6.5). Raw fetch, no SDK — the surface we need is
 * six endpoints, and the official SDK would be a dependency for one provider.
 * Mirrors the integrations/sms + integrations/llm conventions.
 *
 * Pure HTTP: no database access, no config import. The caller supplies the key
 * and (in tests) a fake `fetchImpl`, which is what makes this unit-testable
 * without Jest module mocks.
 */

const API_VERSION = '3.0';
const TIMEOUT_MS = 20_000;
// A malformed links.next could otherwise cycle forever inside a worker.
const MAX_PAGES = 50;
// Refresh a little before the server token actually lapses.
const TOKEN_SKEW_MS = 30_000;

/**
 * A Basiq failure with an explicit retry verdict.
 *
 * `retryable` is the contract between this client and the sync worker: false
 * means the job is rethrown as UnrecoverableError and the connection is marked
 * revoked/error, rather than burning five attempts over ~25 minutes on a
 * consent the merchant has already withdrawn.
 */
export class BasiqError extends Error {
  constructor(message, { status, code, retryable }) {
    super(message);
    this.name = 'BasiqError';
    this.status = status ?? null;
    this.code = code;
    this.retryable = !!retryable;
  }
}

function mapHttpError(status, path, body) {
  const detail = body?.data?.[0]?.detail || body?.detail || body?.message || '';
  const suffix = detail ? `: ${detail}` : '';
  const isTokenCall = path.startsWith('/token');

  // A failure on /token is ALWAYS a platform credential problem, whatever the
  // status. Basiq answers a bad API key with 404 + "Unable to authenticate",
  // not the 401 you would expect — and misreading that as a missing resource
  // tells the merchant their bank consent expired when the real fix is an ops
  // one (correct BASIQ_API_KEY). Check the call before the status.
  if (isTokenCall) {
    return new BasiqError(`Basiq rejected the API key${suffix}`, {
      status,
      code: 'basiq_auth_failed',
      // 5xx and 429 are still worth another attempt; a rejected key is not.
      retryable: status === 429 || status >= 500,
    });
  }

  if (status === 401 || status === 403) {
    return new BasiqError(`Basiq consent is no longer valid${suffix}`, {
      status,
      code: 'basiq_consent_revoked',
      retryable: false,
    });
  }
  if (status === 404) {
    return new BasiqError(`Basiq resource no longer exists${suffix}`, {
      status,
      code: 'basiq_connection_missing',
      retryable: false,
    });
  }
  if (status === 429) {
    return new BasiqError(`Basiq rate-limited the request${suffix}`, {
      status,
      code: 'basiq_rate_limited',
      retryable: true,
    });
  }
  if (status >= 500) {
    return new BasiqError(`Basiq is unavailable (${status})${suffix}`, {
      status,
      code: 'basiq_unavailable',
      retryable: true,
    });
  }
  // 400/422 and anything else in the 4xx range: our request is wrong. Retrying
  // an identical bad request just wastes attempts.
  return new BasiqError(`Basiq rejected the request (${status})${suffix}`, {
    status,
    code: 'basiq_bad_request',
    retryable: false,
  });
}

/**
 * @param {object} opts
 * @param {string} opts.apiKey   BASIQ_API_KEY (already base64 in Basiq's console)
 * @param {string} opts.apiUrl   e.g. https://au-api.basiq.io
 * @param {string} [opts.consentUrl]   hosted Consent UI host
 * @param {Function} [opts.fetchImpl]  injected for tests
 * @param {() => number} [opts.now]    injected clock, for token-expiry tests
 */
export function createBasiqClient({
  apiKey,
  apiUrl,
  consentUrl = 'https://consent.basiq.io',
  fetchImpl = fetch,
  now = () => Date.now(),
}) {
  const base = String(apiUrl || '').replace(/\/$/, '');
  // Cached SERVER_ACCESS token. Held in the closure, never persisted here — the
  // connect service encrypts its own copy for the at-rest requirement.
  let cached = null;

  async function withTimeout(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      return await fetchImpl(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new BasiqError('Basiq request timed out', {
          code: 'basiq_unavailable',
          retryable: true,
        });
      }
      // Network-level failure (DNS, socket reset) — worth another attempt.
      throw new BasiqError(`Basiq request failed: ${err.message}`, {
        code: 'basiq_unavailable',
        retryable: true,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async function readBody(res) {
    const text = await res.text().catch(() => '');
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { detail: text.slice(0, 200) };
    }
  }

  /**
   * Mint a token. Basiq's token endpoint is form-encoded and Basic-authed with
   * the API key; every other call is Bearer-authed with the result.
   *
   * Two scopes matter:
   *   SERVER_ACCESS  — our own back-end calls (users, accounts, transactions)
   *   CLIENT_ACCESS  — bound to one userId, and the ONLY thing that authorises
   *                    the hosted consent UI
   */
  async function requestToken(params) {
    const res = await withTimeout(`${base}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'basiq-version': API_VERSION,
      },
      body: params,
    });
    const body = await readBody(res);
    if (!res.ok) throw mapHttpError(res.status, '/token', body);

    const token = body?.access_token;
    if (!token) {
      throw new BasiqError('Basiq returned no access_token', {
        status: res.status,
        code: 'basiq_bad_request',
        retryable: false,
      });
    }
    return { token, expiresIn: Number(body.expires_in) || 3600 };
  }

  /** Cached SERVER_ACCESS token — reused across calls until it nears expiry. */
  async function getServerToken() {
    if (cached && cached.expiresAt > now() + TOKEN_SKEW_MS) return cached.token;

    const { token, expiresIn } = await requestToken('scope=SERVER_ACCESS');
    cached = { token, expiresAt: now() + expiresIn * 1000 };
    return token;
  }

  /**
   * Authenticated request. `pathOrUrl` may be an absolute URL, because Basiq's
   * pagination `links.next` is absolute — concatenating the base onto it would
   * produce a nonsense URL.
   */
  async function request(pathOrUrl, { method = 'GET', body, headers = {} } = {}) {
    const token = await getServerToken();
    const url = /^https?:\/\//iu.test(pathOrUrl) ? pathOrUrl : `${base}${pathOrUrl}`;
    const res = await withTimeout(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'basiq-version': API_VERSION,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await readBody(res);
    if (!res.ok) {
      // The path, not the URL — an absolute next-page URL would leak the query
      // filter into the error message.
      throw mapHttpError(res.status, pathOrUrl.startsWith('/') ? pathOrUrl : '/', payload);
    }
    return payload;
  }

  // Walk links.next, accumulating `data`. Bounded so a bad cursor cannot spin.
  async function paginate(firstPath) {
    const items = [];
    let next = firstPath;
    let pages = 0;
    while (next && pages < MAX_PAGES) {
      const page = await request(next);
      if (Array.isArray(page?.data)) items.push(...page.data);
      next = page?.links?.next || null;
      pages += 1;
    }
    if (next) {
      logger.warn({ pages }, 'Basiq pagination hit the page cap — results may be truncated');
    }
    return items;
  }

  return {
    getServerToken,

    /** Create the Basiq user that represents this workspace. */
    async createUser({ email, mobile }) {
      const body = {};
      if (email) body.email = email;
      if (mobile) body.mobile = mobile;
      return request('/users', { method: 'POST', body });
    },

    /**
     * Mint the consent URL the merchant is redirected to.
     *
     * Basiq has no auth-link resource: the hosted Consent UI is authorised by a
     * CLIENT_ACCESS token bound to one user, passed as a query parameter. So
     * the "link" is simply that token on the consent host.
     *
     * The token carries the merchant's authority for an hour — treat the URL as
     * a credential. It is returned once, never cached, and `consent_url` is on
     * the logger's redact list.
     *
     * NOTE: where Basiq sends the merchant afterwards is configured per
     * application in the Basiq dashboard, not per request. `redirectUrl` is
     * accepted so callers can express intent (and so the app's own return URL
     * stays in one place), but the dashboard setting is what actually governs
     * it — they must agree or the merchant lands somewhere unexpected.
     */
    async createAuthLink(userId, { redirectUrl } = {}) {
      const { token, expiresIn } = await requestToken(
        `scope=CLIENT_ACCESS&userId=${encodeURIComponent(userId)}`,
      );
      const url = new URL('/home', consentUrl);
      url.searchParams.set('token', token);
      url.searchParams.set('action', 'connect');
      return {
        url: url.toString(),
        id: null,
        expires_at: new Date(now() + expiresIn * 1000).toISOString(),
        redirect_url: redirectUrl ?? null,
      };
    },

    /** Institutions the merchant has consented to. */
    async listConnections(userId) {
      return paginate(`/users/${encodeURIComponent(userId)}/connections`);
    },

    async listAccounts(userId) {
      return paginate(`/users/${encodeURIComponent(userId)}/accounts`);
    },

    /**
     * Transactions posted on or after `since`. Basiq's filter syntax is
     * comma-joined `field.op(value)` expressions.
     */
    async listTransactions(userId, { since } = {}) {
      const params = new URLSearchParams({ limit: '500' });
      if (since) {
        const day = since instanceof Date ? since.toISOString().slice(0, 10) : String(since);
        params.set('filter', `transaction.postDate.gteq('${day}')`);
      }
      return paginate(`/users/${encodeURIComponent(userId)}/transactions?${params.toString()}`);
    },

    /** Ask Basiq to re-pull from the institution before we read. Best-effort. */
    async refreshConnections(userId) {
      return request(`/users/${encodeURIComponent(userId)}/connections/refresh`, { method: 'POST' });
    },
  };
}
