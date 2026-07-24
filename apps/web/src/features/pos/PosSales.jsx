import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { usePosSales } from '@/lib/queries/pos';

const METHOD_META = {
  card: { label: 'Card', icon: I.card },
  cash: { label: 'Cash', icon: I.banknote },
};

function saleQty(s) {
  return (s.lines || []).reduce((a, l) => a + l.qty, 0);
}
function clock(d) {
  return new Date(d).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false });
}
function dateLong(d) {
  return new Date(d).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatCard({ label, value, sub, icon: Ic, tone }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    green: 'bg-emerald-50 text-emerald-600',
  };
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[tone])}>
          <Ic size={18} />
        </div>
      </div>
      <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">{value}</p>
      <p className="text-[11px] text-slate-500 mt-1.5">{sub}</p>
    </Card>
  );
}

function MethodBadge({ method }) {
  const m = METHOD_META[method] || METHOD_META.card;
  const Ic = m.icon;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
      <Ic size={13} className="text-slate-400" /> {m.label}
    </span>
  );
}

// Right-anchored receipt slide-over.
function SaleDetail({ sale, onClose }) {
  if (!sale) return null;
  const refunded = sale.status === 'refunded';
  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <I.receipt size={16} />
            </span>
            <div>
              <p className="font-semibold text-slate-900">{sale.number || sale.id.slice(-8)}</p>
              <p className="text-[11px] text-slate-500">
                {clock(sale.date)} · {sale.terminal || 'Counter'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <I.close size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {refunded && (
            <div className="mb-4 flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-50 border border-red-100 text-[13px] text-red-700">
              <I.undo size={15} /> This sale was refunded. Funds returned to the customer.
            </div>
          )}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 text-center">
              <p className="font-bold tracking-tight text-[15px]">RECEIPT</p>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                {dateLong(sale.date)} · {clock(sale.date)} · {sale.number || sale.id.slice(-8)}
              </p>
            </div>
            <div className="p-5">
              <div className="space-y-2">
                {(sale.lines || []).map((l, i) => (
                  <div key={i} className="flex items-center justify-between text-[13px]">
                    <span className="text-slate-700">
                      {l.qty > 1 && <span className="font-mono text-slate-400 mr-1.5">{l.qty}×</span>}
                      {l.name}
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {fmt.moneyFull(l.price * l.qty)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="my-4 border-t border-dashed border-slate-200" />
              <div className="space-y-1.5 text-[13px]">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-mono">{fmt.moneyFull(sale.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>GST (10%)</span>
                  <span className="font-mono">{fmt.moneyFull(sale.tax)}</span>
                </div>
                {sale.tip > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Tip</span>
                    <span className="font-mono">{fmt.moneyFull(sale.tip)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[16px] font-bold text-slate-900 pt-1">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{fmt.moneyFull(sale.total)}</span>
                </div>
              </div>
              <div className="my-4 border-t border-dashed border-slate-200" />
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <MethodBadge method={sale.method} />
                <span className="font-mono">{refunded ? 'Refunded' : 'Approved'}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            {[
              ['Customer', sale.customer || 'Walk-in'],
              ['Terminal', sale.terminal || '—'],
              ['Payment', METHOD_META[sale.method]?.label || 'Card'],
              ['Status', refunded ? 'Refunded' : 'Completed'],
            ].map(([label, value]) => (
              <div key={label} className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="text-[13px] font-medium text-slate-900 mt-0.5 truncate">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SalesTab({ workspaceId }) {
  const salesQ = usePosSales(workspaceId, {});
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [detail, setDetail] = useState(null);

  const sales = useMemo(() => (salesQ.data?.pages || []).flatMap((pg) => pg.data || []), [salesQ.data]);

  const stats = useMemo(() => {
    const completed = sales.filter((s) => s.status !== 'refunded');
    const gross = completed.reduce((a, s) => a + s.total, 0);
    const count = completed.length;
    const cardShare = count ? (completed.filter((s) => s.method === 'card').length / count) * 100 : 0;
    const units = completed.reduce((a, s) => a + saleQty(s), 0);
    return { gross, count, avg: count ? gross / count : 0, cardShare, units };
  }, [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (q && !(s.number || '').toLowerCase().includes(q) && !(s.customer || '').toLowerCase().includes(q))
        return false;
      if (filter === 'refunded') return s.status === 'refunded';
      if (filter === 'card' || filter === 'cash') return s.method === filter && s.status !== 'refunded';
      return true;
    });
  }, [sales, search, filter]);

  const tabs = [
    { id: 'all', l: 'All' },
    { id: 'card', l: 'Card' },
    { id: 'cash', l: 'Cash' },
    { id: 'refunded', l: 'Refunded' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Today's sales"
          value={fmt.money(stats.gross)}
          sub={`${stats.count} transactions`}
          icon={I.dollar}
          tone="slate"
        />
        <StatCard
          label="Average sale"
          value={fmt.moneyFull(stats.avg)}
          sub="per transaction"
          icon={I.trend}
          tone="blue"
        />
        <StatCard
          label="Card payments"
          value={`${stats.cardShare.toFixed(0)}%`}
          sub="of transactions"
          icon={I.card}
          tone="purple"
        />
        <StatCard label="Items sold" value={String(stats.units)} sub="units" icon={I.boxes} tone="green" />
      </div>

      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by receipt or customer…"
              className="pl-9 h-9"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setFilter(t.id)}
                className={cn(
                  'h-8 px-3 rounded-md text-xs font-medium border transition-colors',
                  filter === t.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                )}
              >
                {t.l}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left">
                {['Sale', 'Time', 'Items', 'Cashier terminal', 'Payment', 'Total', ''].map((hd, i) => (
                  <th
                    key={i}
                    className={cn(
                      'px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400',
                      hd === 'Total' && 'text-right',
                    )}
                  >
                    {hd}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {salesQ.isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No sales found.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setDetail(s)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-slate-900">
                        {s.number || s.id.slice(-8)}
                      </span>
                      {s.status === 'refunded' && (
                        <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                          Refunded
                        </span>
                      )}
                      {s.customer && <p className="text-[11px] text-slate-400 mt-0.5">{s.customer}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{clock(s.date)}</td>
                    <td className="px-4 py-3 text-slate-600">{saleQty(s)}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{s.terminal || '—'}</td>
                    <td className="px-4 py-3">
                      <MethodBadge method={s.method} />
                    </td>
                    <td
                      className={cn(
                        'px-4 py-3 text-right font-mono font-semibold tabular-nums',
                        s.status === 'refunded' ? 'text-slate-400 line-through' : 'text-slate-900',
                      )}
                    >
                      {fmt.moneyFull(s.total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <I.chevRight size={15} className="text-slate-300" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <SaleDetail sale={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
