export const TABS = [
  { id: 'reconcile', label: 'Reconcile' },
  { id: 'accounts', label: 'Bank accounts' },
  { id: 'rules', label: 'Rules' },
];

// The reconcile toolbar's segmented control. `all` sends no status filter.
export const STATUS_TABS = [
  { id: 'unmatched', label: 'To reconcile' },
  { id: 'matched', label: 'Reconciled' },
  { id: 'ignored', label: 'Ignored' },
  { id: 'all', label: 'All' },
];

export const PROVIDER_TONES = {
  basiq: 'green',
  plaid: 'blue',
  manual: 'slate',
};

export const PROVIDER_LABELS = {
  basiq: 'Basiq',
  plaid: 'Plaid',
  manual: 'Manual',
};

export const CONNECTION_TONES = {
  active: 'green',
  pending: 'amber',
  error: 'red',
  revoked: 'slate',
  expired: 'amber',
};

export const DIRECTION_LABELS = {
  any: 'Any direction',
  money_in: 'Money in',
  money_out: 'Money out',
};

export const REFERENCE_TYPE_LABELS = {
  account: 'Account',
  invoice: 'Invoice',
  expense: 'Expense',
};

/**
 * One-click starters for the empty rules tab. Chosen because they are the three
 * lines almost every AU merchant has and nobody wants to code by hand — and
 * because each demonstrates a different condition type.
 *
 * `accountKey` is resolved to a real account id against the workspace chart when
 * the starter is opened, so these stay portable across workspaces.
 */
export const STARTER_RULES = [
  {
    name: 'Bank fees',
    match_description_contains: 'FEE',
    match_direction: 'money_out',
    gst_treatment: 'free', // bank fees are input-taxed, not GST-inclusive
    accountKey: 'operating_expenses',
  },
  {
    name: 'Stripe payouts',
    match_description_contains: 'STRIPE',
    match_direction: 'money_in',
    gst_treatment: 'free',
    accountKey: 'stripe_clearing',
  },
  {
    name: 'Interest received',
    match_description_contains: 'INTEREST',
    match_direction: 'money_in',
    gst_treatment: 'free',
    accountKey: 'sales_income',
  },
];

/** Turn a provider error code into something a merchant can act on. */
export function bankingErrorMessage(err, fallback = 'Something went wrong.') {
  const code = err?.code;
  if (code === 'basiq_not_configured') {
    return 'Bank feeds are not configured on this server yet — contact support.';
  }
  if (code === 'plaid_disabled') {
    return "Plaid connections aren't enabled on your workspace yet.";
  }
  // A platform credential problem, not the merchant's. Telling them to
  // reconnect would send them round a loop that cannot succeed.
  if (code === 'basiq_auth_failed') {
    return 'Bank feeds are misconfigured on this server — the Basiq API key was rejected. Contact support.';
  }
  if (code === 'basiq_consent_revoked' || code === 'basiq_connection_missing') {
    return 'Your bank connection has expired. Reconnect to keep importing transactions.';
  }
  if (code === 'basiq_rate_limited') {
    return 'Your bank is rate-limiting us. Try again in a few minutes.';
  }
  if (code === 'basiq_unavailable') {
    return 'Your bank is not responding right now. We will retry automatically.';
  }
  return err?.message || fallback;
}
