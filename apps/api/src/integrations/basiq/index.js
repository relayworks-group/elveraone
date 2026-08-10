import { config } from '../../lib/config.js';
import { createBasiqClient, BasiqError } from './client.js';
import { createFakeBasiqClient } from './fake.js';

/**
 * Basiq integration entry point (Jira 6.3–6.5).
 *
 * Provider selection follows integrations/email and integrations/sms: in tests
 * we always return the fake, so a real BASIQ_API_KEY in a developer's .env
 * cannot cause the suite to hit the network.
 */

let cached = null;

export function isBasiqConfigured() {
  return !!config.basiq.apiKey;
}

/**
 * Fail with an actionable 503 when the platform Basiq key is missing.
 *
 * Callers invoke this explicitly rather than relying on getBasiqClient(),
 * because in tests the client resolves to the fake regardless — the "not
 * configured" path still has to be reachable from a test.
 */
export function assertBasiqConfigured() {
  if (isBasiqConfigured()) return;
  // Typed 503, matching getStripe() — the fix is an env var, not a code change,
  // so the client deserves an actionable error rather than a masked 500.
  const err = new Error(
    'Bank feeds are not configured on this server (BASIQ_API_KEY is not set). Set it in /etc/elvera/<env>.env (or apps/api/.env in dev).',
  );
  err.statusCode = 503;
  err.code = 'basiq_not_configured';
  throw err;
}

/**
 * The memoised client. Throws a typed 503 when unconfigured, so callers never
 * have to check first.
 */
export function getBasiqClient() {
  if (config.env === 'test') {
    // Not memoised: each call returns a fresh recorder over the shared fixture
    // state, so a test that swaps fixtures mid-run sees them.
    return createFakeBasiqClient();
  }
  assertBasiqConfigured();
  if (!cached) {
    cached = createBasiqClient({
      apiKey: config.basiq.apiKey,
      apiUrl: config.basiq.apiUrl,
      consentUrl: config.basiq.consentUrl,
    });
  }
  return cached;
}

// Test seam — drop the memoised client so a config change takes effect.
export function __resetBasiqClient() {
  cached = null;
}

export { BasiqError };
export { mapBasiqAccount, mapBasiqTransaction, basiqExternalId } from './mappers.js';
