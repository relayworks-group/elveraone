import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { I } from '@/components/ui/icon';

/**
 * Loading / error / empty states for the reconcile screen.
 *
 * The empties are split four ways on purpose. "No bank accounts yet" and
 * "nothing matches these filters" look identical if you render one generic
 * empty box, and on a banking screen the first reads as "my data is missing".
 */

/** Row-shaped skeletons — the reconcile row's geometry is fixed and known. */
export function ReconcileLoading({ rows = 6 }) {
  return (
    <Card className="p-0 overflow-hidden">
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1.1fr)] items-center gap-3 px-3 py-3"
          >
            <Skeleton className="h-4 w-4 rounded" />
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-full max-w-[240px] rounded-lg" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function ReconcileError({ message, onRetry }) {
  return (
    <Card className="p-10 text-center">
      <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 grid place-items-center mx-auto mb-3">
        <I.alertTri size={20} />
      </div>
      <p className="text-sm font-semibold text-slate-900">Couldn&apos;t load your bank feed</p>
      <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{message}</p>
      {onRetry && (
        <Button size="sm" variant="outline" className="mt-4" onClick={onRetry}>
          <I.refresh size={14} className="mr-1.5" /> Try again
        </Button>
      )}
    </Card>
  );
}

function EmptyShell({ icon, tone = 'slate', title, body, action }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-500',
    emerald: 'bg-emerald-50 text-emerald-600',
    blue: 'bg-blue-50 text-blue-600',
  };
  return (
    <Card className="p-10 text-center">
      <div className={`w-11 h-11 rounded-xl grid place-items-center mx-auto mb-3 ${tones[tone]}`}>{icon}</div>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {body && <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

/** First run: nothing is connected. Must read as a next step, not an error. */
export function NoBankAccountsState({ onConnect }) {
  return (
    <EmptyShell
      icon={<I.bank size={20} />}
      tone="blue"
      title="Connect your bank to start reconciling"
      body="Import your transactions automatically, then match them to accounts, invoices and expenses in a couple of clicks."
      action={
        <Button size="sm" onClick={onConnect}>
          <I.link size={14} className="mr-1.5" /> Connect a bank account
        </Button>
      }
    />
  );
}

/** A feed exists but has imported nothing yet. */
export function NoTransactionsState({ onSync, syncing }) {
  return (
    <EmptyShell
      icon={<I.sheet size={20} />}
      title="No transactions imported yet"
      body="Your first import can take a few minutes. You can also trigger it now."
      action={
        onSync && (
          <Button size="sm" variant="outline" onClick={onSync} disabled={syncing}>
            <I.refresh size={14} className="mr-1.5" /> {syncing ? 'Syncing…' : 'Sync now'}
          </Button>
        )
      }
    />
  );
}

/** Everything is reconciled — a genuine achievement, not an absence. */
export function AllCaughtUpState() {
  return (
    <EmptyShell
      icon={<I.checkCircle size={20} />}
      tone="emerald"
      title="You're all caught up"
      body="Every transaction has been reconciled. New ones will appear here after the next sync."
    />
  );
}

export function NoResultsState({ onClear }) {
  return (
    <EmptyShell
      icon={<I.filter size={20} />}
      title="No transactions match these filters"
      body="Try widening the date range or clearing the search."
      action={
        <Button size="sm" variant="outline" onClick={onClear}>
          Clear filters
        </Button>
      }
    />
  );
}
