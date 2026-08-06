import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { useInvoices, flattenInvoices } from '@/lib/queries/invoice';
import { useExpenses } from '@/lib/queries/expense';
import { defaultTargetTypeFor, rankCandidates } from './lib/match-suggest';

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'account', label: 'Accounts' },
  { id: 'invoice', label: 'Invoices' },
  { id: 'expense', label: 'Expenses' },
];

const GROUP_LABELS = { account: 'Accounts', invoice: 'Invoices', expense: 'Expenses' };

/**
 * Search across accounts, invoices and expenses to pick what a bank line should
 * reconcile against.
 *
 * Structure is lifted from features/invoices/ProductPicker: a portalled,
 * fixed-position menu that closes on scroll. That is not decoration — the
 * reconcile list lives inside a `Card` with `overflow-hidden`, and AppLayout's
 * <main> is the scrollport, so a plain absolute dropdown would be clipped.
 */
export function MatchTargetPicker({ txn, accounts, value, onPick, disabled }) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);
  const popRef = useRef(null);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.max(r.width, 340);
    // Keep it on screen when the row sits near the right edge.
    const left = Math.min(r.left, window.innerWidth - width - 12);
    setRect({ left: Math.max(12, left), top: r.bottom + 4, width });
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onMove = () => setOpen(false);
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  return (
    <div className="min-w-0">
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (open) return setOpen(false);
          place();
          return setOpen(true);
        }}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-xs transition-colors',
          value
            ? 'border-slate-300 bg-white text-slate-800'
            : 'border-dashed border-slate-300 bg-slate-50/60 text-slate-500 hover:bg-slate-50',
          disabled && 'opacity-50',
        )}
      >
        <span className="truncate">
          {value ? (
            <>
              <span className="font-medium">{value.label}</span>
              {value.sublabel && <span className="text-slate-500"> · {value.sublabel}</span>}
            </>
          ) : (
            'Choose account, invoice or expense…'
          )}
        </span>
        <I.chevDown size={13} className="shrink-0 text-slate-400" />
      </button>

      {open &&
        rect &&
        createPortal(
          <div
            ref={popRef}
            style={{ position: 'fixed', left: rect.left, top: rect.top, width: rect.width, zIndex: 60 }}
            className="max-h-[22rem] overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          >
            {/* Its own component so the invoice/expense queries unmount with the
                menu — otherwise every row on the page would keep them alive. */}
            <MatchTargetMenu
              txn={txn}
              accounts={accounts}
              value={value}
              onPick={(target) => {
                onPick(target);
                setOpen(false);
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

function MatchTargetMenu({ txn, accounts, value, onPick }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  // Money in defaults to invoices, money out to expenses — one less click in
  // the common case, without hiding the other types.
  const [type, setType] = useState(() => defaultTargetTypeFor(txn));

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const wantsInvoices = type === 'all' || type === 'invoice';
  const wantsExpenses = type === 'all' || type === 'expense';

  const invoiceQ = useInvoices(txn.workspace_id, { q: debounced || undefined, limit: 10 });
  const expenseQ = useExpenses(txn.workspace_id, { q: debounced || undefined, limit: 10 });

  const groups = useMemo(() => {
    const term = debounced.toLowerCase();

    // Accounts are already cached page-wide, so this filters locally — no
    // network round trip per keystroke.
    const accountCandidates = (accounts || [])
      .filter((a) => a.is_active !== false)
      .filter((a) => !term || `${a.code} ${a.name}`.toLowerCase().includes(term))
      .map((a) => ({
        id: a.id,
        type: 'account',
        label: a.code,
        sublabel: a.name,
        amount: null,
        date: null,
      }));

    const invoiceCandidates = wantsInvoices
      ? flattenInvoices(invoiceQ)
          .filter((inv) => inv.status !== 'void' && inv.status !== 'paid')
          .map((inv) => ({
            id: inv.id,
            type: 'invoice',
            label: inv.invoice_number || 'Invoice',
            sublabel: inv.customer_name,
            amount: Number(inv.total) - Number(inv.paid_amount || 0),
            date: inv.issue_date,
          }))
      : [];

    const expenseCandidates = wantsExpenses
      ? (expenseQ.data?.pages || [])
          .flatMap((p) => p?.data || [])
          .map((e) => ({
            id: e.id,
            type: 'expense',
            label: e.payee,
            sublabel: fmt.date(e.date),
            amount: Number(e.total),
            date: e.date,
          }))
      : [];

    const ranked = rankCandidates(txn, {
      accounts: type === 'all' || type === 'account' ? accountCandidates : [],
      invoices: invoiceCandidates,
      expenses: expenseCandidates,
    });

    return [
      { id: 'invoice', items: ranked.invoices },
      { id: 'expense', items: ranked.expenses },
      { id: 'account', items: ranked.accounts.slice(0, term ? 25 : 12) },
    ].filter((g) => g.items.length > 0);
  }, [accounts, debounced, expenseQ.data, invoiceQ, txn, type, wantsExpenses, wantsInvoices]);

  const loading = (wantsInvoices && invoiceQ.isLoading) || (wantsExpenses && expenseQ.isLoading);

  return (
    <>
      <div className="sticky top-0 z-10 space-y-1.5 border-b border-slate-100 bg-white p-2">
        <div className="relative">
          <I.search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search accounts, invoices, expenses…"
            className="h-7 pl-7 text-xs"
          />
        </div>
        <div className="flex items-center gap-1">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setType(f.id)}
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                type === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading && groups.length === 0 ? (
        <p className="px-3 py-4 text-xs text-slate-400">Searching…</p>
      ) : groups.length === 0 ? (
        <p className="px-3 py-4 text-xs text-slate-400">No matches</p>
      ) : (
        groups.map((group) => (
          <div key={group.id}>
            <p className="sticky top-[4.4rem] bg-slate-50/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {GROUP_LABELS[group.id]}
            </p>
            <ul className="py-0.5">
              {group.items.map((item) => (
                <li key={`${item.type}-${item.id}`}>
                  <button
                    type="button"
                    onClick={() => onPick(item)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-slate-50',
                      value?.id === item.id && value?.type === item.type && 'bg-slate-50',
                    )}
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-medium text-slate-800">{item.label}</span>
                      {item.sublabel && <span className="text-slate-500"> · {item.sublabel}</span>}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {item.exact && (
                        <Badge tone="green" size="xs">
                          Exact
                        </Badge>
                      )}
                      {item.amount != null && (
                        <span className="font-mono tabular-nums text-slate-500">
                          {fmt.moneyFull(item.amount)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </>
  );
}
