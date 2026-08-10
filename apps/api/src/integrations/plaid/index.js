import { config } from '../../lib/config.js';
import { createPlaidClient, PlaidError } from './client.js';
import { createFakePlaidClient } from './fake.js';

/**
 * Plaid integration entry point (Jira 6.6) — feature-flagged off by default.
 *
 * `assertPlaidEnabled` is the gate every connect endpoint calls first, so a
 * workspace on the AU-only default gets an actionable 503 rather than a request
 * that fails deep inside the client with no credentials.
 */

let cached = null;

export function isPlaidEnabled() {
  return !!config.plaid.enabled;
}

export function assertPlaidEnabled() {
  if (isPlaidEnabled() && config.plaid.clientId && config.plaid.secret) return;
  const err = new Error(
    isPlaidEnabled()
      ? 'Plaid is enabled but not configured (PLAID_CLIENT_ID / PLAID_SECRET are not set).'
      : 'Plaid bank connections are not enabled on this server.',
  );
  err.statusCode = 503;
  err.code = 'plaid_disabled';
  throw err;
}

export function getPlaidClient() {
  if (config.env === 'test') return createFakePlaidClient();
  assertPlaidEnabled();
  if (!cached) {
    cached = createPlaidClient({
      clientId: config.plaid.clientId,
      secret: config.plaid.secret,
      apiUrl: config.plaid.apiUrl,
    });
  }
  return cached;
}

export function __resetPlaidClient() {
  cached = null;
}

export { PlaidError };
export { mapPlaidAccount, mapPlaidTransaction, plaidExternalId } from './mappers.js';
