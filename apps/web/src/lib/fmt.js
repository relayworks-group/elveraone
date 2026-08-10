import { formatDistanceToNow } from 'date-fns';

// Minus sign U+2212, not a hyphen: it aligns with digits in a tabular-nums
// column, where a hyphen sits high and narrow.
const MINUS = '−';

/**
 * Parse a date for display.
 *
 * A bare 'YYYY-MM-DD' (every DATEONLY column the API returns) is parsed as UTC
 * midnight by the Date constructor, which renders as the PREVIOUS day in any
 * negative-offset timezone. Pinning it to local midnight keeps an invoice dated
 * the 1st showing as the 1st everywhere.
 */
function parseDate(value) {
  if (!value) return null;
  const d =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const fmt = {
  money: (n, currency = 'AUD') =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n),
  moneyFull: (n, currency = 'AUD') =>
    new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(n),

  /**
   * Money with an explicit direction — for bank feeds, where the sign IS the
   * meaning. Without this, callers reach for `moneyFull(Math.abs(n))` and money
   * out renders identically to money in.
   */
  signedMoney: (n, currency = 'AUD') => {
    const value = Number(n) || 0;
    const body = fmt.moneyFull(Math.abs(value), currency);
    if (value > 0) return `+${body}`;
    if (value < 0) return `${MINUS}${body}`;
    return body;
  },

  num: (n) => new Intl.NumberFormat('en-AU').format(n),
  pct: (n, d = 1) => `${n >= 0 ? '+' : ''}${n.toFixed(d)}%`,

  /** '5 Aug' — table rows, where the year is usually noise. */
  date: (value, fallback = '') => {
    const d = parseDate(value);
    return d ? d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) : fallback;
  },

  /** '5 Aug 2026' — headers and tooltips, where the year matters. */
  dateLong: (value, fallback = '') => {
    const d = parseDate(value);
    return d ? d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : fallback;
  },

  /** '2 hours ago' — freshness signals like a feed's last sync. */
  relativeTime: (value, fallback = '') => {
    const d = parseDate(value);
    return d ? formatDistanceToNow(d, { addSuffix: true }) : fallback;
  },
};
