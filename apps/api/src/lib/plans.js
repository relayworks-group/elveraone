import { config } from './config.js';
import { logger } from './logger.js';

/**
 * Plan tiers — what each one buys the workspace.
 *
 *   trial    → 30-day taste of Expert features (default for new workspaces)
 *   beginner → solo operator, no GST or payroll, small catalogue
 *   advanced → small team, GST-registered, no payroll
 *   expert   → full feature set, no caps
 *
 * `product_limit` / `user_limit`: NULL means no cap. `features` is the
 * canonical source of truth for what each plan unlocks — the gates
 * read this map rather than checking the plan string directly, so
 * adding a new tier or rebalancing flags is one-line.
 *
 * Caps are cached on the workspace row (`product_limit`, `user_limit`)
 * by the subscription webhook handlers so feature-gate checks don't
 * have to re-resolve price → tier → limits on every request.
 */
export const PLAN_DEFINITIONS = {
  trial: {
    tier: 'trial',
    monthly_price: 0,
    product_limit: null, // no cap
    user_limit: null, // no cap
    features: { gst: true, payroll: true },
  },
  beginner: {
    tier: 'beginner',
    monthly_price: 29,
    product_limit: 20,
    user_limit: 1,
    features: { gst: false, payroll: false },
  },
  advanced: {
    tier: 'advanced',
    monthly_price: 49,
    product_limit: 100,
    user_limit: 3,
    features: { gst: true, payroll: false },
  },
  expert: {
    tier: 'expert',
    monthly_price: 79,
    product_limit: null,
    user_limit: null,
    features: { gst: true, payroll: true },
  },
};

/**
 * Resolve a Stripe price id to a plan definition. Falls back to
 * `trial` (with a one-time warning log) when the price isn't
 * recognised — a misconfigured env shouldn't break the webhook
 * pipeline, but it should be loud.
 */
const warnedPrices = new Set();

export function planForPriceId(priceId) {
  if (!priceId) return PLAN_DEFINITIONS.trial;

  const map = {
    [config.stripe.prices.beginner]: 'beginner',
    [config.stripe.prices.advanced]: 'advanced',
    [config.stripe.prices.expert]: 'expert',
  };
  // Drop '' keys so an unset env var doesn't map every price to a
  // tier by accident.
  delete map[''];

  const tier = map[priceId];
  if (!tier) {
    if (!warnedPrices.has(priceId)) {
      warnedPrices.add(priceId);
      logger.warn(
        { priceId },
        'plans: unknown Stripe price id; falling back to trial. Set STRIPE_PRICE_* env vars.',
      );
    }
    return PLAN_DEFINITIONS.trial;
  }
  return PLAN_DEFINITIONS[tier];
}

/**
 * Resolve a plan definition for a workspace row. Cheap on the hot
 * path — no DB, no Stripe — but always trust the row's `plan` field
 * over re-deriving from the price id so a manual plan override (set
 * by an admin) is honoured.
 */
export function planForWorkspace(workspace) {
  if (!workspace) return PLAN_DEFINITIONS.trial;
  return PLAN_DEFINITIONS[workspace.plan] || PLAN_DEFINITIONS.trial;
}

/**
 * Does the workspace's plan unlock a feature? Pass the feature key
 * (`'gst'`, `'payroll'`) as it appears in PLAN_DEFINITIONS[*].features.
 */
export function hasFeature(workspace, feature) {
  const def = planForWorkspace(workspace);
  return !!def.features?.[feature];
}
