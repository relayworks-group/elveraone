import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { explainError } from '@/lib/explain-error';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { useAccounts } from '@/lib/queries/account';
import { useBankAccounts } from '@/lib/queries/bank-account';
import { useBankingOverview, useSyncBankFeeds } from '@/lib/queries/banking';
import { useImportedTransactions, flattenImportedTransactions } from '@/lib/queries/imported-transaction';
import { BankingTabs } from './BankingTabs';
import { ReconcileTab } from './ReconcileTab';
import { BankAccountsTab } from './BankAccountsTab';
import { RulesTab } from './RulesTab';
import { useBankingFilters } from './lib/use-banking-filters';

/**
 * Banking (EPIC 6) — one route, three tabs on `?tab=`.
 *
 * Search-param tabs rather than nested routes because the Basiq consent return
 * URL has to carry `tab` and `connect` (and any filters) in one bag, and
 * AppLayout's PAGE_TITLES lookup is an exact pathname match that sub-routes
 * would break.
 *
 * The chart of accounts and the feed list are fetched here so switching tabs
 * costs nothing.
 */
export function Banking() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { filters, queryFilters, hasFilters, patch, setTab, clearFilters, searchParams, setSearchParams } =
    useBankingFilters();

  const overviewQ = useBankingOverview(workspaceId);
  const accountsQ = useAccounts(workspaceId);
  const assetAccountsQ = useAccounts(workspaceId, { type: 'asset' });
  const bankAccountsQ = useBankAccounts(workspaceId);
  const syncMut = useSyncBankFeeds(workspaceId);

  // A small, recent slice of the feed, used only for the rule editor's live
  // preview. Cheap, and it keeps RulesTab free of query wiring.
  const sampleQ = useImportedTransactions(workspaceId, { status: 'unmatched', limit: 50 });

  const bankAccounts = bankAccountsQ.data || [];
  const accounts = accountsQ.data || [];
  const overview = overviewQ.data;

  async function syncNow() {
    try {
      const res = await syncMut.mutateAsync({});
      const n = res?.data?.enqueued || 0;
      if (n === 0) {
        toast('Nothing to sync', { description: 'Connect a bank account to import transactions.' });
      } else {
        toast.success('Sync started', {
          description: 'New transactions will appear here in a moment.',
        });
      }
    } catch (err) {
      toast.error(explainError(err, "Couldn't start a sync."));
    }
  }

  return (
    <PageShell
      title="Banking"
      subtitle="Import your bank transactions and reconcile them against your accounts."
      actions={
        bankAccounts.length > 0 && (
          <Button size="sm" variant="outline" disabled={syncMut.isPending} onClick={syncNow}>
            <I.refresh size={14} className="mr-1.5" />
            {syncMut.isPending ? 'Syncing…' : 'Sync now'}
          </Button>
        )
      }
    >
      <BankingTabs active={filters.tab} onChange={setTab} unmatchedCount={overview?.unmatched_count || 0} />

      <div className="pt-1">
        {filters.tab === 'reconcile' && (
          <ReconcileTab
            workspaceId={workspaceId}
            accounts={accounts}
            bankAccounts={bankAccounts}
            filters={filters}
            queryFilters={queryFilters}
            hasFilters={hasFilters}
            patch={patch}
            clearFilters={clearFilters}
            onGoToAccounts={() => setTab('accounts')}
            onSync={syncNow}
            syncing={syncMut.isPending}
          />
        )}

        {filters.tab === 'accounts' && (
          <BankAccountsTab
            workspaceId={workspaceId}
            overview={overview}
            bankAccounts={bankAccounts}
            assetAccounts={assetAccountsQ.data || []}
            loadingAccounts={assetAccountsQ.isLoading}
            searchParams={searchParams}
            setSearchParams={setSearchParams}
            onSync={syncNow}
            syncing={syncMut.isPending}
          />
        )}

        {filters.tab === 'rules' && (
          <RulesTab
            workspaceId={workspaceId}
            accounts={accounts}
            bankAccounts={bankAccounts}
            sampleTransactions={flattenImportedTransactions(sampleQ)}
            onGoToReconcile={() => setTab('reconcile')}
          />
        )}
      </div>
    </PageShell>
  );
}
