import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { I } from '@/components/ui/icon';
import { MatchTargetPicker } from './MatchTargetPicker';

/**
 * Rule-driven suggestion. Because picking a target is what enables the Match
 * button, accepting a suggestion IS clicking Match — there is deliberately no
 * separate "accept" action, which would fork the mental model.
 */
function SuggestionChip({ target, onChange }) {
  return (
    <div className="flex h-9 items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-2.5">
      <span className="flex min-w-0 items-center gap-1.5 text-xs">
        <I.sparkles size={12} className="shrink-0 text-blue-500" />
        <Badge tone="blue" size="xs">
          Rule
        </Badge>
        <span className="truncate text-slate-800">
          <span className="font-medium">{target.label}</span>
          {target.sublabel && <span className="text-slate-500"> · {target.sublabel}</span>}
        </span>
      </span>
      <button
        type="button"
        onClick={onChange}
        className="shrink-0 text-[11px] font-medium text-blue-700 hover:underline"
      >
        Change
      </button>
    </div>
  );
}

/**
 * One statement line, split left-to-right: bank feed → action → your ledger.
 *
 * Row-level rather than page-level split. Reconciliation is a per-transaction
 * decision, and a page-level feed/ledger split makes the merchant hold a
 * selection in their head and ping-pong between panes for every single row.
 */
export function ReconcileRow({
  txn,
  accounts,
  target,
  isSuggestion,
  selected,
  onSelect,
  onPickTarget,
  onClearSuggestion,
  onMatch,
  onUnmatch,
  onIgnore,
  onUnignore,
  busy,
  showBankName,
}) {
  const isMatched = txn.status === 'matched';
  const isIgnored = txn.status === 'ignored';
  const moneyIn = txn.amount > 0;

  return (
    <div
      className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1.1fr)] items-center gap-3 px-3 py-2.5 transition-colors',
        selected ? 'bg-blue-50/40' : 'hover:bg-slate-50/60',
        busy && 'opacity-60',
      )}
    >
      {/* Selection — hidden on reconciled rows, which have no bulk action. */}
      <div className="w-4">
        {!isMatched && (
          <Checkbox checked={selected} onCheckedChange={() => onSelect(txn.id)} aria-label="Select" />
        )}
      </div>

      {/* Bank feed side */}
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <time
            dateTime={txn.date}
            title={fmt.dateLong(txn.date)}
            className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400"
          >
            {fmt.date(txn.date)}
          </time>
          <span className="truncate text-sm text-slate-800">{txn.description || '—'}</span>
        </div>
        {(showBankName || txn.merchant_name) && (
          <p className="mt-0.5 truncate text-[11px] text-slate-400">
            {[showBankName && txn.bank_account?.name, txn.merchant_name].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>

      {/* Amount + the action for this row's state */}
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'w-28 text-right font-mono text-sm tabular-nums',
            moneyIn ? 'text-emerald-600' : 'text-slate-800',
          )}
        >
          {fmt.signedMoney(txn.amount, txn.bank_account?.currency || 'AUD')}
        </span>
        <div className="w-[104px] shrink-0">
          {isMatched ? (
            <div className="flex items-center gap-1">
              <Badge tone="green" size="xs">
                <I.check size={11} /> Reconciled
              </Badge>
              <button
                type="button"
                onClick={() => onUnmatch(txn)}
                disabled={busy}
                title="Undo this match"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <I.undo size={13} />
              </button>
            </div>
          ) : isIgnored ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onUnignore(txn)}>
              <I.refresh size={13} className="mr-1" /> Restore
            </Button>
          ) : (
            <Button size="sm" disabled={!target || busy} onClick={() => onMatch(txn)}>
              Match
            </Button>
          )}
        </div>
      </div>

      {/* Ledger side */}
      <div className="min-w-0">
        {isMatched ? (
          <p className="truncate text-xs text-slate-500">
            {txn.matched_reference_type === 'invoice'
              ? 'Invoice payment'
              : txn.matched_reference_type === 'expense'
                ? 'Expense'
                : 'Posted to the ledger'}
          </p>
        ) : isIgnored ? (
          <p className="text-xs text-slate-400">Ignored</p>
        ) : isSuggestion && target ? (
          <SuggestionChip target={target} onChange={() => onClearSuggestion(txn.id)} />
        ) : (
          <div className="flex items-center gap-1.5">
            <MatchTargetPicker
              txn={txn}
              accounts={accounts}
              value={target}
              onPick={(picked) => onPickTarget(txn.id, picked)}
              disabled={busy}
            />
            <button
              type="button"
              onClick={() => onIgnore(txn)}
              disabled={busy}
              title="Ignore this transaction"
              className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <I.eyeOff size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
