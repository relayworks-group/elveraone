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

  if (status === 401 || status === 403) {
    return isTokenCall
      ? new BasiqError(`Basiq rejected the API key${suffix}`, {
          status,
          code: 'basiq_auth_failed',
          retryable: false,
        })
      : new BasiqError(`Basiq consent is no longer valid${suffix}`, {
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
 * @param {Function} [opts.fetchImpl]  injected for tests
 * @param {() => number} [opts.now]    injected clock, for token-expiry tests
 */
export function createBasiqClient({ apiKey, apiUrl, fetchImpl = fetch, now = () => Date.now() }) {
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
   * Fetch (and cache) a SERVER_ACCESS token. Basiq's token endpoint is form
   * encoded and Basic-authed with the API key; everything else is Bearer-authed
   * with the result.
   */
  async function getServerToken() {
    if (cached && cached.expiresAt > now() + TOKEN_SKEW_MS) return cached.token;

    const res = await withTimeout(`${base}/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'basiq-version': API_VERSION,
      },
      body: 'scope=SERVER_ACCESS',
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
    const ttlMs = (Number(body.expires_in) || 3600) * 1000;
    cached = { token, expiresAt: now() + ttlMs };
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
     * Mint the single-use consent URL the merchant is redirected to. Short-lived
     * — never cache it, never log it.
     */
    async createAuthLink(userId, { redirectUrl } = {}) {
      const body = redirectUrl ? { mobile: undefined, redirect: redirectUrl } : {};
      const res = await request(`/users/${encodeURIComponent(userId)}/auth_links`, {
        method: 'POST',
        body,
      });
      const url = res?.links?.public || res?.url || res?.data?.url || null;
      if (!url) {
        throw new BasiqError('Basiq returned no consent URL', {
          code: 'basiq_bad_request',
          retryable: false,
        });
      }
      return { url, id: res?.id ?? null, expires_at: res?.expiresAt ?? null };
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
