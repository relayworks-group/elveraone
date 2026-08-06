import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { fmt } from '@/lib/fmt';
import { explainError } from '@/lib/explain-error';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { I } from '@/components/ui/icon';
import { useCreateBankAccount, useUpdateBankAccount, useDeleteBankAccount } from '@/lib/queries/bank-account';
import {
  useBasiqConnectInit,
  useBasiqConnectFinalise,
  useDisconnectBankConnection,
} from '@/lib/queries/banking';
import { ConnectBankCard } from './ConnectBankCard';
import { BankAccountModal } from './BankAccountModal';
import { PROVIDER_LABELS, PROVIDER_TONES, bankingErrorMessage } from './constants';
import { stashPendingConnection, readPendingConnection, clearPendingConnection } from './lib/basiq-session';

// Older than this and the feed is probably stuck, not just quiet.
const STALE_MS = 48 * 60 * 60 * 1000;

export function BankAccountsTab({
  workspaceId,
  overview,
  bankAccounts,
  assetAccounts,
  loadingAccounts,
  searchParams,
  setSearchParams,
  onSync,
  syncing,
}) {
  const [redirecting, setRedirecting] = useState(false);
  const [finaliseFailed, setFinaliseFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(null);

  const initMut = useBasiqConnectInit(workspaceId);
  const finaliseMut = useBasiqConnectFinalise(workspaceId);
  const disconnectMut = useDisconnectBankConnection(workspaceId);
  const createMut = useCreateBankAccount(workspaceId);
  const updateMut = useUpdateBankAccount(workspaceId);
  const deleteMut = useDeleteBankAccount(workspaceId);

  const connections = overview?.connections || [];
  const basiq = connections.find((c) => c.provider === 'basiq' && c.status !== 'revoked');
  const plaid = connections.find((c) => c.provider === 'plaid' && c.status !== 'revoked');

  // Guards the return-from-consent effect. React 18 StrictMode double-invokes
  // effects in development and connect-finalise is NOT idempotent at the HTTP
  // layer, so without this every dev round-trip creates a second connection.
  // PaymentsTab gets away without one because its effect only refetches.
  const handledReturn = useRef(false);

  useEffect(() => {
    if (handledReturn.current) return;
    const flag = searchParams.get('connect');
    if (!flag) return;
    handledReturn.current = true;

    if (flag === 'return') finalise();
    else toast('Bank connection cancelled', { description: 'Nothing was changed.' });

    // Strip ONLY `connect` — `tab` and any filters have to survive, which is
    // why this uses the merge form rather than replacing the whole bag.
    const next = new URLSearchParams(searchParams);
    next.delete('connect');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function finalise() {
    const pending = readPendingConnection();
    try {
      const res = await finaliseMut.mutateAsync(
        pending?.connection_id ? { connection_id: pending.connection_id } : {},
      );
      clearPendingConnection();
      setFinaliseFailed(false);
      const n = res?.data?.bank_accounts?.length || 0;
      toast.success(`Connected — ${n} account${n === 1 ? '' : 's'} linked`, {
        description: 'Your transactions are importing now and will appear shortly.',
      });
    } catch (err) {
      setFinaliseFailed(true);
      toast.error(bankingErrorMessage(err, "We couldn't finish connecting your bank."));
    }
  }

  async function startBasiq() {
    setRedirecting(true);
    try {
      // window.location.origin, NOT lib/host.js#appOrigin() — that falls back to
      // the production host when VITE_APP_URL is unset, which would send a local
      // dev consent redirect to production.
      const redirectUrl = `${window.location.origin}/banking?tab=accounts&connect=return`;
      const res = await initMut.mutateAsync({ redirect_url: redirectUrl });
      // A full-page redirect wipes React state, so the connection id has to
      // survive outside it.
      stashPendingConnection({ connection_id: res?.data?.connection_id });
      window.location.assign(res.data.consent_url);
    } catch (err) {
      setRedirecting(false);
      toast.error(bankingErrorMessage(err, 'Could not start the bank connection.'));
    }
  }

  async function saveAccount(values) {
    try {
      if (editing) await updateMut.mutateAsync({ id: editing.id, ...values });
      else await createMut.mutateAsync(values);
      setModalOpen(false);
      setEditing(null);
      toast.success(editing ? 'Bank account updated' : 'Bank account added');
    } catch (err) {
      toast.error(explainError(err, "Couldn't save that bank account."));
    }
  }

  async function removeAccount() {
    const target = confirmDelete;
    setConfirmDelete(null);
    try {
      await deleteMut.mutateAsync(target.id);
      toast.success('Bank account removed');
    } catch (err) {
      toast.error(explainError(err, "Couldn't remove that bank account."));
    }
  }

  async function disconnect() {
    const target = confirmDisconnect;
    setConfirmDisconnect(null);
    try {
      await disconnectMut.mutateAsync(target.id);
      toast.success('Bank disconnected', {
        description: 'Your imported transactions and their journals are unchanged.',
      });
    } catch (err) {
      toast.error(explainError(err, "Couldn't disconnect that bank."));
    }
  }

  const busy = redirecting || initMut.isPending || finaliseMut.isPending;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <ConnectBankCard
          icon={<I.bank size={20} />}
          name="Basiq"
          description="Connect an Australian bank account and import transactions automatically."
          connection={basiq}
          busy={busy}
          onConnect={startBasiq}
          onDisconnect={basiq ? () => setConfirmDisconnect(basiq) : undefined}
          onRetryFinalise={finaliseFailed ? finalise : undefined}
          connectLabel="Connect with Basiq"
        />

        {/*
          Rendered only when the server says Plaid is on. A disabled button with
          a tooltip just generates support tickets; absence is cleaner, and
          re-enabling is this one boolean.
        */}
        {overview?.plaid_enabled && (
          <ConnectBankCard
            icon={<I.wallet size={20} />}
            name="Plaid"
            description="Connect a non-Australian bank account."
            connection={plaid}
            busy={busy}
            onConnect={() => toast('Plaid connection is coming soon.')}
            connectLabel="Connect with Plaid"
          />
        )}

        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-semibold text-slate-900">Manual account</p>
            <p className="mt-0.5 text-sm text-slate-500">
              Track an account you reconcile by hand, without a live feed.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <I.plus size={14} className="mr-1.5" /> Add manually
          </Button>
        </Card>
      </div>

      {bankAccounts.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <p className="text-sm font-semibold text-slate-800">
              Bank accounts <span className="font-normal text-slate-400">({bankAccounts.length})</span>
            </p>
            <Button size="sm" variant="ghost" disabled={syncing} onClick={onSync}>
              <I.refresh size={13} className="mr-1" /> {syncing ? 'Syncing…' : 'Sync all'}
            </Button>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/60">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2">Account</th>
                <th className="px-4 py-2">Ledger account</th>
                <th className="px-4 py-2">Source</th>
                <th className="px-4 py-2 text-right">Balance</th>
                <th className="px-4 py-2">Last synced</th>
                <th className="w-20 px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bankAccounts.map((b) => {
                const stale =
                  b.last_synced_at && Date.now() - new Date(b.last_synced_at).getTime() > STALE_MS;
                return (
                  <tr key={b.id} className={`group hover:bg-slate-50/60 ${b.is_active ? '' : 'opacity-60'}`}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500">
                          <I.bank size={14} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">
                            {b.name}
                            {b.masked_number && (
                              <span className="ml-1.5 font-normal text-slate-400">{b.masked_number}</span>
                            )}
                          </p>
                          {b.institution && (
                            <p className="truncate text-xs text-slate-400">{b.institution}</p>
                          )}
                        </div>
                        {!b.is_active && (
                          <Badge tone="slate" size="xs">
                            Inactive
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {b.chart_account ? (
                        <Badge tone="slate" size="xs">
                          {b.chart_account.code} · {b.chart_account.name}
                        </Badge>
                      ) : (
                        <Badge tone="amber" size="xs">
                          Not linked
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={PROVIDER_TONES[b.provider] || 'slate'} size="xs">
                        {PROVIDER_LABELS[b.provider] || b.provider}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {b.current_balance == null ? '—' : fmt.moneyFull(b.current_balance, b.currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        title={b.last_synced_at ? fmt.dateLong(b.last_synced_at) : undefined}
                        className={`text-xs ${stale ? 'text-amber-600' : 'text-slate-500'}`}
                      >
                        {b.last_synced_at ? fmt.relativeTime(b.last_synced_at) : 'Never'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          title="Edit"
                          onClick={() => {
                            setEditing(b);
                            setModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <I.edit size={14} />
                        </button>
                        <button
                          type="button"
                          title="Remove"
                          onClick={() => setConfirmDelete(b)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <I.trash size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <BankAccountModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSubmit={saveAccount}
        initial={editing}
        assetAccounts={assetAccounts}
        loadingAccounts={loadingAccounts}
        busy={createMut.isPending || updateMut.isPending}
      />

      <ConfirmModal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={removeAccount}
        tone="red"
        title={`Remove ${confirmDelete?.name}?`}
        description="Unreconciled transactions for this account are deleted. Reconciled ones keep their journals — you'll be asked to unmatch them first."
        confirmLabel="Remove"
        busy={deleteMut.isPending}
      />

      <ConfirmModal
        open={!!confirmDisconnect}
        onClose={() => setConfirmDisconnect(null)}
        onConfirm={disconnect}
        tone="amber"
        title="Disconnect this bank?"
        description="New transactions stop importing. Everything already imported — and every journal you've posted — stays exactly as it is."
        confirmLabel="Disconnect"
        busy={disconnectMut.isPending}
      />
    </div>
  );
}
