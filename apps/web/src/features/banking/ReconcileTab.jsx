import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { explainError } from '@/lib/explain-error';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { I } from '@/components/ui/icon';
import {
  useImportedTransactions,
  flattenImportedTransactions,
  useIgnoreTransaction,
  useUnignoreTransaction,
  useBulkIgnoreTransactions,
} from '@/lib/queries/imported-transaction';
import { useMatchTransaction, useUnmatchTransaction } from '@/lib/queries/reconciliation';
import { ReconcileRow } from './ReconcileRow';
import { ReconcileBulkBar } from './ReconcileBulkBar';
import { ApplyRulesButton } from './ApplyRulesButton';
import { STATUS_TABS, bankingErrorMessage } from './constants';
import { runSequential } from './lib/bulk';
import { describeTarget } from './lib/match-suggest';
import {
  ReconcileLoading,
  ReconcileError,
  NoBankAccountsState,
  NoTransactionsState,
  AllCaughtUpState,
  NoResultsState,
} from './states';

const BULK_CONFIRM_THRESHOLD = 10;

export function ReconcileTab({
  workspaceId,
  accounts,
  bankAccounts,
  filters,
  queryFilters,
  hasFilters,
  patch,
  clearFilters,
  onGoToAccounts,
  onSync,
  syncing,
}) {
  // Chosen match targets, keyed by transaction id. Held here rather than in the
  // row so a background refetch (another tab's mutation, a rules run) cannot
  // wipe work in progress.
  const [picks, setPicks] = useState({});
  const [cleared, setCleared] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmIgnore, setConfirmIgnore] = useState(null);

  const query = useImportedTransactions(workspaceId, queryFilters);
  const rows = flattenImportedTransactions(query);

  const matchMut = useMatchTransaction(workspaceId);
  const unmatchMut = useUnmatchTransaction(workspaceId);
  const ignoreMut = useIgnoreTransaction(workspaceId);
  const unignoreMut = useUnignoreTransaction(workspaceId);
  const bulkIgnoreMut = useBulkIgnoreTransactions(workspaceId);

  /**
   * A row's target: an explicit pick wins, otherwise the rules-engine
   * suggestion (unless the merchant dismissed it with "Change").
   */
  const targetFor = useCallback(
    (txn) => {
      if (picks[txn.id]) return { target: picks[txn.id], isSuggestion: false };
      if (cleared[txn.id] || !txn.suggested_account) return { target: null, isSuggestion: false };
      const a = txn.suggested_account;
      return {
        target: { id: a.id, type: 'account', label: a.code, sublabel: a.name },
        isSuggestion: true,
      };
    },
    [picks, cleared],
  );

  const selectedRows = rows.filter((r) => selected.has(r.id));
  const selectedNet = selectedRows.reduce((s, r) => s + Number(r.amount), 0);
  const selectedSuggested = selectedRows.filter((r) => targetFor(r).target);

  const resetSelection = () => setSelected(new Set());

  const toggleSelect = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Filter changes invalidate the selection and any in-flight picks — they
  // refer to rows that may no longer be on screen.
  const patchFilters = (next) => {
    resetSelection();
    setPicks({});
    setCleared({});
    patch(next);
  };

  async function matchOne(txn) {
    const { target } = targetFor(txn);
    if (!target) return;
    setBusyId(txn.id);
    try {
      await matchMut.mutateAsync({
        imported_transaction_id: txn.id,
        reference_type: target.type,
        reference_id: target.id,
      });
      setPicks((p) => {
        const next = { ...p };
        delete next[txn.id];
        return next;
      });
      toast.success(`Reconciled to ${describeTarget(target)}`);
    } catch (err) {
      toast.error(bankingErrorMessage(err, explainError(err, "Couldn't reconcile that transaction.")));
    } finally {
      setBusyId(null);
    }
  }

  async function unmatchOne(txn) {
    setBusyId(txn.id);
    try {
      await unmatchMut.mutateAsync(txn.id);
      toast.success('Match undone');
    } catch (err) {
      toast.error(explainError(err, "Couldn't undo that match."));
    } finally {
      setBusyId(null);
    }
  }

  async function ignoreOne(txn) {
    setBusyId(txn.id);
    try {
      await ignoreMut.mutateAsync(txn.id);
    } catch (err) {
      toast.error(explainError(err, "Couldn't ignore that transaction."));
    } finally {
      setBusyId(null);
    }
  }

  async function unignoreOne(txn) {
    setBusyId(txn.id);
    try {
      await unignoreMut.mutateAsync(txn.id);
    } catch (err) {
      toast.error(explainError(err, "Couldn't restore that transaction."));
    } finally {
      setBusyId(null);
    }
  }

  /** Sequential: each match posts a journal, so no parallel fan-out. */
  async function matchSelectedSuggested() {
    setBulkBusy(true);
    const toastId = toast.loading(`Reconciling ${selectedSuggested.length}…`);
    const { ok, failed } = await runSequential(selectedSuggested, async (txn) => {
      const { target } = targetFor(txn);
      await matchMut.mutateAsync({
        imported_transaction_id: txn.id,
        reference_type: target.type,
        reference_id: target.id,
      });
    });
    setBulkBusy(false);
    resetSelection();
    if (failed.length === 0) toast.success(`${ok} reconciled`, { id: toastId });
    else toast.warning(`${ok} reconciled · ${failed.length} failed`, { id: toastId });
  }

  async function ignoreSelected() {
    setConfirmIgnore(null);
    setBulkBusy(true);
    try {
      const res = await bulkIgnoreMut.mutateAsync([...selected]);
      const { ignored = 0, skipped = 0 } = res?.data || {};
      resetSelection();
      toast.success(`${ignored} ignored${skipped ? ` · ${skipped} skipped` : ''}`);
    } catch (err) {
      toast.error(explainError(err, "Couldn't ignore those transactions."));
    } finally {
      setBulkBusy(false);
    }
  }

  async function restoreSelected() {
    setBulkBusy(true);
    const toastId = toast.loading(`Restoring ${selected.size}…`);
    const { ok, failed } = await runSequential([...selected], (id) => unignoreMut.mutateAsync(id));
    setBulkBusy(false);
    resetSelection();
    if (failed.length === 0) toast.success(`${ok} restored`, { id: toastId });
    else toast.warning(`${ok} restored · ${failed.length} failed`, { id: toastId });
  }

  const summary = useMemo(() => {
    const inflow = rows.filter((r) => r.amount > 0).reduce((s, r) => s + Number(r.amount), 0);
    const outflow = rows.filter((r) => r.amount < 0).reduce((s, r) => s + Number(r.amount), 0);
    const oldest = rows.length ? rows[rows.length - 1].date : null;
    return { inflow, outflow, oldest };
  }, [rows]);

  // ── States ──
  if (bankAccounts.length === 0) return <NoBankAccountsState onConnect={onGoToAccounts} />;
  if (query.isLoading) return <ReconcileLoading />;
  if (query.isError) {
    return (
      <ReconcileError
        message={explainError(query.error, 'Please try again in a moment.')}
        onRetry={() => query.refetch()}
      />
    );
  }

  const showBankName = !filters.bank_account_id && bankAccounts.length > 1;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-3">
        {/* Toolbar */}
        <Card className="p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={filters.q}
                onChange={(e) => patchFilters({ q: e.target.value })}
                placeholder="Search description or merchant…"
                className="h-9 pl-9"
              />
            </div>
            <NativeSelect
              value={filters.bank_account_id}
              onChange={(e) => patchFilters({ bank_account_id: e.target.value })}
              className="h-9 w-auto"
            >
              <option value="">All bank accounts</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
            <Input
              type="date"
              value={filters.from}
              onChange={(e) => patchFilters({ from: e.target.value })}
              className="h-9 w-auto"
              aria-label="From date"
            />
            <Input
              type="date"
              value={filters.to}
              onChange={(e) => patchFilters({ to: e.target.value })}
              className="h-9 w-auto"
              aria-label="To date"
            />
            {hasFilters && (
              <Button size="sm" variant="ghost" onClick={clearFilters}>
                Clear
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => patchFilters({ status: s.id })}
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                  filters.status === s.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                )}
              >
                {s.label}
              </button>
            ))}
            <span className="ml-auto text-xs text-slate-400">
              {rows.length}
              {query.hasNextPage ? '+' : ''} shown
            </span>
          </div>
        </Card>

        {selected.size > 0 && (
          <ReconcileBulkBar
            count={selected.size}
            net={selectedNet}
            currency={bankAccounts[0]?.currency || 'AUD'}
            suggestedCount={selectedSuggested.length}
            status={filters.status}
            busy={bulkBusy}
            onClear={resetSelection}
            onMatchSuggested={matchSelectedSuggested}
            onIgnore={() =>
              selected.size >= BULK_CONFIRM_THRESHOLD ? setConfirmIgnore(selected.size) : ignoreSelected()
            }
            onRestore={restoreSelected}
          />
        )}

        {rows.length === 0 ? (
          hasFilters ? (
            <NoResultsState onClear={clearFilters} />
          ) : filters.status === 'unmatched' ? (
            <AllCaughtUpState />
          ) : (
            <NoTransactionsState onSync={onSync} syncing={syncing} />
          )
        ) : (
          <>
            {/* Makes the left-to-right reading explicit. */}
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1.1fr)] gap-3 px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              <span className="w-4" />
              <span>Bank feed</span>
              <span className="w-[236px] text-right">Amount</span>
              <span>Your ledger</span>
            </div>

            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-slate-100">
                {rows.map((txn) => {
                  const { target, isSuggestion } = targetFor(txn);
                  return (
                    <ReconcileRow
                      key={txn.id}
                      txn={txn}
                      accounts={accounts}
                      target={target}
                      isSuggestion={isSuggestion}
                      selected={selected.has(txn.id)}
                      showBankName={showBankName}
                      busy={busyId === txn.id || bulkBusy}
                      onSelect={toggleSelect}
                      onPickTarget={(id, picked) => setPicks((p) => ({ ...p, [id]: picked }))}
                      onClearSuggestion={(id) => setCleared((c) => ({ ...c, [id]: true }))}
                      onMatch={matchOne}
                      onUnmatch={unmatchOne}
                      onIgnore={ignoreOne}
                      onUnignore={unignoreOne}
                    />
                  );
                })}
              </div>
            </Card>

            {query.hasNextPage && (
              <div className="flex justify-center">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={query.isFetchingNextPage}
                  onClick={() => query.fetchNextPage()}
                >
                  {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Summary rail — xl only, so laptops give the split row full width. */}
      <aside className="hidden xl:block">
        <div className="sticky top-4 space-y-3">
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">This view</p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Money in</dt>
                <dd className="font-mono tabular-nums text-emerald-600">{fmt.signedMoney(summary.inflow)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Money out</dt>
                <dd className="font-mono tabular-nums text-slate-800">{fmt.signedMoney(summary.outflow)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                <dt className="font-medium text-slate-700">Net</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {fmt.signedMoney(summary.inflow + summary.outflow)}
                </dd>
              </div>
              {summary.oldest && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                  <dt className="text-slate-500">Oldest</dt>
                  <dd className="text-slate-700">{fmt.date(summary.oldest)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Rules</p>
            <p className="mt-2 text-xs text-slate-500">
              Apply your rules to suggest or auto-reconcile matching transactions.
            </p>
            <ApplyRulesButton workspaceId={workspaceId} className="mt-3 w-full" />
          </Card>
        </div>
      </aside>

      <ConfirmModal
        open={confirmIgnore != null}
        onClose={() => setConfirmIgnore(null)}
        onConfirm={ignoreSelected}
        tone="amber"
        title={`Ignore ${confirmIgnore} transactions?`}
        description="They'll be hidden from the reconcile list. You can restore them from the Ignored tab at any time."
        confirmLabel="Ignore them"
        busy={bulkBusy}
      />
    </div>
  );
}
