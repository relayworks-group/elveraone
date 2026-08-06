import crypto from 'node:crypto';

/**
 * Normalise Basiq payloads into the platform's own shapes.
 *
 * Keeping this at the edge means nothing downstream ever reasons about provider
 * semantics — in particular the sign convention, which differs between
 * providers and is the easiest thing in the epic to get silently wrong.
 */

/**
 * Basiq's `amount` is a signed string where NEGATIVE means money out of the
 * account — the same convention imported_transactions uses, so it passes
 * through unchanged. (Plaid's is inverted; see the Plaid mapper.)
 */
function signedAmount(raw) {
  const n = Number(raw?.amount);
  return Number.isFinite(n) ? n : 0;
}

function isoDay(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * A stable per-line identity. Basiq supplies `id`, but a defensive fallback
 * matters: external_id is NOT NULL and uniquely indexed, so a missing id would
 * otherwise fail the insert — and a random one would defeat dedup on every
 * re-sync. Hashing the immutable fields gives the same id for the same line.
 */
export function basiqExternalId(raw) {
  if (raw?.id) return String(raw.id);
  const seed = [
    raw?.account ?? '',
    isoDay(raw?.postDate ?? raw?.transactionDate) ?? '',
    raw?.amount ?? '',
    raw?.description ?? '',
    raw?.balance ?? '',
  ].join('|');
  return `sha1:${crypto.createHash('sha1').update(seed).digest('hex')}`;
}

export function mapBasiqAccount(raw) {
  const accountNo = raw?.accountNo ? String(raw.accountNo) : null;
  return {
    provider_account_id: String(raw?.id ?? ''),
    name: raw?.name || raw?.accountHolder || accountNo || 'Bank account',
    institution: raw?.institution?.name || raw?.institution || null,
    // Display tail only — we never store a full account number.
    masked_number: accountNo ? `••••${accountNo.slice(-4)}` : null,
    currency: (raw?.currency || 'AUD').toUpperCase(),
    current_balance: raw?.balance == null ? null : Number(raw.balance),
  };
}

export function mapBasiqTransaction(raw) {
  return {
    external_id: basiqExternalId(raw),
    provider_account_id: raw?.account ? String(raw.account) : null,
    date: isoDay(raw?.postDate ?? raw?.transactionDate),
    posted_at: raw?.postDate ? new Date(raw.postDate) : null,
    description: raw?.description ? String(raw.description).slice(0, 500) : null,
    merchant_name: raw?.subClass?.title || raw?.enrich?.merchant?.businessName || null,
    amount: signedAmount(raw),
    balance: raw?.balance == null ? null : Number(raw.balance),
    raw,
  };
}
