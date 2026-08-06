import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { fmt } from '@/lib/fmt';
import { I } from '@/components/ui/icon';

/**
 * Selection actions. Mirrors ProductsList's BulkBar visually so the gesture
 * reads the same everywhere in the app.
 *
 * `Match suggested` is the highest-leverage control on this screen: a rules-run
 * typically leaves dozens of correct suggestions, and without it the merchant
 * clicks Match once per row.
 */
export function ReconcileBulkBar({
  count,
  net,
  currency,
  suggestedCount,
  status,
  onClear,
  onMatchSuggested,
  onIgnore,
  onRestore,
  busy,
}) {
  return (
    <Card className="p-0 overflow-hidden border-slate-300">
      <div className="flex flex-wrap items-center gap-2 bg-slate-50/60 px-3 py-2">
        <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
          {count} selected
        </span>
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
        >
          Clear
        </button>

        <span className="h-5 w-px bg-slate-200" />

        {status === 'ignored' ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={onRestore}>
            <I.refresh size={13} className="mr-1" /> Restore
          </Button>
        ) : (
          <>
            <Button size="sm" disabled={busy || suggestedCount === 0} onClick={onMatchSuggested}>
              <I.sparkles size={13} className="mr-1" />
              Match suggested{suggestedCount > 0 ? ` (${suggestedCount})` : ''}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={onIgnore}>
              <I.eyeOff size={13} className="mr-1" /> Ignore
            </Button>
          </>
        )}

        <span className="ml-auto text-xs text-slate-500">
          Net: <span className="font-mono tabular-nums text-slate-800">{fmt.signedMoney(net, currency)}</span>
        </span>
      </div>
    </Card>
  );
}
