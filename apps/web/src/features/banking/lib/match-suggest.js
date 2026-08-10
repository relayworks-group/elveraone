/**
 * Ranking for the match target picker — pure, so it is unit-tested.
 *
 * The picker searches three different entity types at once (accounts, invoices,
 * expenses). Without ranking, an exact-amount invoice match would sit below an
 * alphabetically-lucky account, and the merchant would scroll past the one
 * option that is almost certainly right.
 */

const CENTS = (n) => Math.round((Number(n) || 0) * 100);
const DAY_MS = 86_400_000;

/**
 * Which entity type to show first for a given line.
 *
 * Money in is usually a customer paying an invoice; money out is usually a
 * supplier cost. Getting this default right removes a click from the common
 * case without hiding anything.
 */
export function defaultTargetTypeFor(txn) {
  return Number(txn?.amount) > 0 ? 'invoice' : 'expense';
}

/** Does this candidate's amount exactly equal the line's? */
export function isExactAmount(txn, candidate) {
  if (candidate?.amount == null) return false;
  return CENTS(Math.abs(txn?.amount)) === CENTS(Math.abs(candidate.amount));
}

function tokenOverlap(a, b) {
  if (!a || !b) return 0;
  const norm = (s) =>
    String(s)
      .toLowerCase()
      .split(/[^a-z0-9]+/u)
      .filter((t) => t.length > 2);
  const left = new Set(norm(a));
  if (left.size === 0) return 0;
  const right = norm(b);
  if (right.length === 0) return 0;
  const hits = right.filter((t) => left.has(t)).length;
  return hits / right.length;
}

/**
 * Higher is better.
 *
 * Exact amount dominates deliberately — for a bank line, an amount that matches
 * to the cent is far stronger evidence than a similar description, and weighting
 * them comparably would let a fuzzy name beat an exact figure.
 */
export function scoreCandidate(txn, candidate) {
  let score = 0;

  if (isExactAmount(txn, candidate)) score += 100;

  if (candidate?.date && txn?.date) {
    const gap = Math.abs(new Date(txn.date) - new Date(candidate.date)) / DAY_MS;
    if (Number.isFinite(gap)) {
      // Settlement usually lands within a few days of the document date.
      if (gap <= 3) score += 20;
      else if (gap <= 14) score += 10;
      else if (gap <= 45) score += 3;
    }
  }

  const haystack = `${txn?.description || ''} ${txn?.merchant_name || ''}`;
  score += Math.round(tokenOverlap(haystack, candidate?.label) * 25);

  return score;
}

/**
 * Merge the three candidate lists into one ranked list per group.
 *
 * Candidates arrive already shaped as { id, type, label, sublabel, amount, date }
 * so this stays free of API knowledge.
 */
export function rankCandidates(txn, { accounts = [], invoices = [], expenses = [] } = {}) {
  const rank = (items) =>
    items
      .map((item) => ({ ...item, score: scoreCandidate(txn, item), exact: isExactAmount(txn, item) }))
      .sort((a, b) => b.score - a.score || String(a.label).localeCompare(String(b.label)));

  return { accounts: rank(accounts), invoices: rank(invoices), expenses: rank(expenses) };
}

/**
 * The single best cross-type suggestion, or null.
 *
 * Only ever an exact amount match: anything weaker is a guess, and a wrong
 * one-click suggestion on a money screen costs more trust than it saves clicks.
 */
export function bestCandidate(txn, groups) {
  const ranked = rankCandidates(txn, groups);
  const all = [...ranked.invoices, ...ranked.expenses, ...ranked.accounts];
  const top = all.filter((c) => c.exact).sort((a, b) => b.score - a.score)[0];
  return top || null;
}

/** Human label for a chosen target, used by the chip and the success toast. */
export function describeTarget(target) {
  if (!target) return '';
  return target.sublabel ? `${target.label} · ${target.sublabel}` : target.label;
}
