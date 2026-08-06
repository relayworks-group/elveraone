/**
 * Plaid REST client (Jira 6.6) — behind PLAID_ENABLED, non-AU feeds.
 *
 * Raw fetch, no `plaid` npm dependency: shipping a package for a flag-disabled
 * feature is cost with no benefit, and Plaid's API is plain JSON POSTs with
 * credentials in the body.
 *
 * Same error contract as the Basiq client — every failure carries a `retryable`
 * verdict the sync worker uses to decide between retrying and revoking.
 */

const TIMEOUT_MS = 20_000;
const MAX_PAGES = 50;

export class PlaidError extends Error {
  constructor(message, { status, code, retryable }) {
    super(message);
    this.name = 'PlaidError';
    this.status = status ?? null;
    this.code = code;
    this.retryable = !!retryable;
  }
}

function mapHttpError(status, body) {
  const plaidCode = body?.error_code || '';
  const detail = body?.error_message ? `: ${body.error_message}` : '';

  // The merchant must re-authenticate — retrying cannot help.
  if (plaidCode === 'ITEM_LOGIN_REQUIRED' || plaidCode === 'ITEM_NOT_FOUND') {
    return new PlaidError(`Plaid item needs re-authentication${detail}`, {
      status,
      code: 'plaid_item_login_required',
      retryable: false,
    });
  }
  if (plaidCode === 'INVALID_API_KEYS' || status === 401 || status === 403) {
    return new PlaidError(`Plaid rejected the credentials${detail}`, {
      status,
      code: 'plaid_auth_failed',
      retryable: false,
    });
  }
  if (plaidCode === 'RATE_LIMIT_EXCEEDED' || status === 429) {
    return new PlaidError(`Plaid rate-limited the request${detail}`, {
      status,
      code: 'plaid_rate_limited',
      retryable: true,
    });
  }
  // Plaid returns 400 with PRODUCT_NOT_READY while it back-fills a new Item;
  // that resolves on its own, so it is worth another attempt.
  if (plaidCode === 'PRODUCT_NOT_READY' || status >= 500) {
    return new PlaidError(`Plaid is not ready (${status})${detail}`, {
      status,
      code: 'plaid_unavailable',
      retryable: true,
    });
  }
  return new PlaidError(`Plaid rejected the request (${status})${detail}`, {
    status,
    code: 'plaid_bad_request',
    retryable: false,
  });
}

export function createPlaidClient({ clientId, secret, apiUrl, fetchImpl = fetch }) {
  const base = String(apiUrl || '').replace(/\/$/, '');

  async function post(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res;
    try {
      res = await fetchImpl(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Plaid authenticates in the body, not a header.
        body: JSON.stringify({ client_id: clientId, secret, ...body }),
        signal: controller.signal,
      });
    } catch (err) {
      const timedOut = err.name === 'AbortError';
      throw new PlaidError(timedOut ? 'Plaid request timed out' : `Plaid request failed: ${err.message}`, {
        code: 'plaid_unavailable',
        retryable: true,
      });
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text().catch(() => '');
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { error_message: text.slice(0, 200) };
      }
    }
    if (!res.ok) throw mapHttpError(res.status, payload);
    return payload || {};
  }

  return {
    async createLinkToken({ clientUserId, countryCodes, redirectUri }) {
      return post('/link/token/create', {
        user: { client_user_id: String(clientUserId) },
        client_name: 'Elvera',
        products: ['transactions'],
        country_codes: countryCodes?.length ? countryCodes : ['US'],
        language: 'en',
        ...(redirectUri ? { redirect_uri: redirectUri } : {}),
      });
    },

    async exchangePublicToken(publicToken) {
      return post('/item/public_token/exchange', { public_token: publicToken });
    },

    async listAccounts(accessToken) {
      const res = await post('/accounts/get', { access_token: accessToken });
      return res.accounts || [];
    },

    /**
     * /transactions/sync — cursor-paged. Returns added + modified rows; because
     * imported_transactions dedups on external_id, a modified row is simply a
     * no-op re-import rather than something we have to reconcile.
     */
    async syncTransactions(accessToken, { cursor } = {}) {
      const items = [];
      let next = cursor || null;
      let pages = 0;
      for (;;) {
        const res = await post('/transactions/sync', {
          access_token: accessToken,
          ...(next ? { cursor: next } : {}),
          count: 500,
        });
        items.push(...(res.added || []), ...(res.modified || []));
        next = res.next_cursor || next;
        pages += 1;
        if (!res.has_more || pages >= MAX_PAGES) break;
      }
      return { items, next_cursor: next };
    },

    async removeItem(accessToken) {
      return post('/item/remove', { access_token: accessToken });
    },
  };
}
