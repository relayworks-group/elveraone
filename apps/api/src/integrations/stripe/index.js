import Stripe from 'stripe';
import { config } from '../../lib/config.js';

/**
 * Lazy-initialised Stripe client. The SDK validates the secret key when
 * the first request fires, not on construction — so in environments
 * without `STRIPE_SECRET_KEY` (CI, local dev without Stripe), importing
 * this module is safe; only the actual API call will fail.
 *
 * Use `getStripe()` from the checkout service so a missing key surfaces
 * a clear 503 instead of a cryptic null-deref.
 */
let client = null;

export function getStripe() {
  if (!config.stripe.secretKey) {
    const err = new Error('Stripe is not configured (STRIPE_SECRET_KEY missing)');
    err.statusCode = 503;
    err.code = 'stripe_not_configured';
    throw err;
  }
  if (!client) {
    client = new Stripe(config.stripe.secretKey, {
      apiVersion: '2024-06-20',
      typescript: false,
      maxNetworkRetries: 2,
    });
  }
  return client;
}

/** True when Stripe credentials are present — used by /health and the
 *  optional skip-Stripe path in tests. */
export function isStripeConfigured() {
  return !!config.stripe.secretKey;
}

// ─── Stripe Connect (storefront payments, ADR 0001) ───────────────────
// Express connected accounts: Elvera onboards merchants via Stripe-hosted
// Account Links and never touches their bank details or secret keys.

/** Create an Express connected account for a merchant store. */
export function createConnectAccount({ email, country = 'AU', workspaceId, businessName }) {
  return getStripe().accounts.create({
    type: 'express',
    country,
    email: email || undefined,
    business_profile: businessName ? { name: businessName } : undefined,
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
    metadata: { workspace_id: workspaceId },
  });
}

/** Hosted onboarding link for an account (or to resume/refresh onboarding). */
export function createAccountLink({ accountId, refreshUrl, returnUrl }) {
  return getStripe().accountLinks.create({
    account: accountId,
    refresh_url: refreshUrl,
    return_url: returnUrl,
    type: 'account_onboarding',
  });
}

/** Current capability/status snapshot for a connected account. */
export function retrieveConnectAccount(accountId) {
  return getStripe().accounts.retrieve(accountId);
}
