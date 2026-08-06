import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const DEFAULTS = { tab: 'reconcile', status: 'unmatched' };

/**
 * Banking's URL state — tab plus the reconcile filters.
 *
 * Everything goes through the MERGE form of setSearchParams. The habit
 * elsewhere in the app is `setSearchParams({ tab: id })`, which replaces the
 * whole bag; here that would silently drop the `connect` flag the Basiq return
 * depends on, along with any filters the merchant had applied. Centralising it
 * means no call site has to remember.
 */
export function useBankingFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(
    () => ({
      tab: searchParams.get('tab') || DEFAULTS.tab,
      status: searchParams.get('status') || DEFAULTS.status,
      bank_account_id: searchParams.get('bank_account_id') || '',
      from: searchParams.get('from') || '',
      to: searchParams.get('to') || '',
      q: searchParams.get('q') || '',
    }),
    [searchParams],
  );

  const patch = useCallback(
    (next) => {
      setSearchParams(
        (prev) => {
          const merged = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(next)) {
            // A value equal to its default is noise in the URL.
            if (v === '' || v === null || v === undefined || v === DEFAULTS[k]) merged.delete(k);
            else merged.set(k, v);
          }
          return merged;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setTab = useCallback((tab) => patch({ tab }), [patch]);

  const clearFilters = useCallback(() => patch({ bank_account_id: '', from: '', to: '', q: '' }), [patch]);

  // Does the merchant have a filter applied beyond the status segment? Drives
  // the "no results" vs "nothing here yet" empty states.
  const hasFilters = !!(filters.bank_account_id || filters.from || filters.to || filters.q);

  /** Only the parts the transactions endpoint understands. */
  const queryFilters = useMemo(
    () => ({
      status: filters.status === 'all' ? '' : filters.status,
      bank_account_id: filters.bank_account_id,
      from: filters.from,
      to: filters.to,
      q: filters.q,
      limit: 50,
    }),
    [filters],
  );

  return { filters, queryFilters, hasFilters, patch, setTab, clearFilters, searchParams, setSearchParams };
}
