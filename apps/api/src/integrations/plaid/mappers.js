import crypto from 'node:crypto';

/**
 * Normalise Plaid payloads.
 *
 * THE SIGN TRAP: Plaid's `amount` is positive when money LEAVES the account —
 * the exact inverse of Basiq and of imported_transactions.amount. Getting this
 * wrong does not throw; it silently reverses every journal the reconciler
 * posts. It is negated here, at the edge, and unit-tested.
 * https://plaid.com/docs/api/products/transactions/#transactions-get-response-transactions-amount
 */

export function plaidExternalId(raw) {
  if (raw?.transaction_id) return String(raw.transaction_id);
  const seed = [raw?.account_id ?? '', raw?.date ?? '', raw?.amount ?? '', raw?.name ?? ''].join('|');
  return `sha1:${crypto.createHash('sha1').update(seed).digest('hex')}`;
}

export function mapPlaidAccount(raw) {
  const mask = raw?.mask ? String(raw.mask) : null;
  return {
    provider_account_id: String(raw?.account_id ?? ''),
    name: raw?.official_name || raw?.name || 'Bank account',
    institution: raw?.institution_name || null,
    masked_number: mask ? `••••${mask}` : null,
    currency: (raw?.balances?.iso_currency_code || 'USD').toUpperCase(),
    current_balance: raw?.balances?.current == null ? null : Number(raw.balances.current),
  };
}

export function mapPlaidTransaction(raw) {
  const amount = Number(raw?.amount);
  return {
    external_id: plaidExternalId(raw),
    provider_account_id: raw?.account_id ? String(raw.account_id) : null,
    date: raw?.date || null,
    posted_at: raw?.datetime ? new Date(raw.datetime) : null,
    description: raw?.name ? String(raw.name).slice(0, 500) : null,
    merchant_name: raw?.merchant_name || null,
    // Negated — see the header.
    amount: Number.isFinite(amount) ? -amount : 0,
    balance: null,
    raw,
  };
}
