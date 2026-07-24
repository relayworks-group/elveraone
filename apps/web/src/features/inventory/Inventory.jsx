import { useMemo, useState } from 'react';
import { PageShell } from '@/components/ui/page-shell';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useInventory } from '@/lib/queries/inventory';

// Inventory — visual layout pulled directly from
// new_design/inventory/{app,page}.jsx. Single-location flavour
// because our backend has one stock_quantity per product, not the
// 3-location split the design shows. Other columns + chrome match.

export function Inventory() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [tab, setTab] = useState('stock');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filters = useMemo(() => ({ q: search || undefined, limit: 100 }), [search]);
  const query = useInventory(workspaceId, filters);
  const allRows = useMemo(() => query.data?.rows || [], [query.data]);

  const rows = useMemo(() => {
    if (statusFilter === 'all') return allRows;
    return allRows.filter((r) => stockStatus(r) === statusFilter);
  }, [allRows, statusFilter]);

  return (
    <PageShell
      title="Inventory"
      subtitle="Stock across the catalogue with reorder thresholds — wired to the same database as Products."
      actions={
        <>
          <Button size="md" variant="outline" disabled>
            <I.sheet size={14} /> Start stocktake
          </Button>
          <Button size="md" variant="outline" disabled>
            <I.refresh size={14} /> New transfer
          </Button>
          <Button size="md" variant="primary" disabled>
            <I.plus size={14} /> New purchase order
          </Button>
        </>
      }
    >
      <InventoryStats rows={allRows} />

      {/* ── Tab bar ── */}
      <div className="flex items-center gap-6 border-b border-slate-200">
        {[
          { id: 'stock', l: 'Stock levels', n: allRows.length, enabled: true },
          { id: 'movements', l: 'Movements', n: 0, enabled: false },
          { id: 'pos', l: 'Purchase orders', n: 0, enabled: false },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={!t.enabled}
            onClick={() => t.enabled && setTab(t.id)}
            className={cn(
              'relative inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors -mb-px',
              tab === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900',
              !t.enabled && 'opacity-50 cursor-not-allowed hover:text-slate-500',
            )}
            title={!t.enabled ? 'Coming soon' : undefined}
          >
            {t.l}
            <span
              className={cn(
                'text-[10px] font-mono px-1.5 py-0.5 rounded',
                tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500',
              )}
            >
              {t.n}
            </span>
          </button>
        ))}
      </div>

      {tab === 'stock' ? (
        <>
          {/* ── Filter card ── */}
          <Card className="p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[240px]">
                <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, SKU or category…"
                  className="pl-9 h-9"
                />
              </div>
              {/* Single-location LocationFilter look — disabled until multi-loc lands. */}
              <div className="flex items-center gap-1 p-0.5 rounded-lg border border-slate-200 bg-slate-50 h-9">
                <button
                  type="button"
                  className="px-2.5 h-8 rounded-md text-xs font-medium whitespace-nowrap bg-white text-slate-900 shadow-sm border border-slate-200"
                >
                  All locations
                </button>
              </div>
              <Button variant="outline" size="md" disabled>
                <I.download size={13} /> Export
              </Button>
            </div>
            <div className="flex items-center gap-1.5 mt-3 flex-wrap">
              {[
                { id: 'all', l: 'All' },
                { id: 'in', l: 'In stock' },
                { id: 'low', l: 'Low' },
                { id: 'out', l: 'Out' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatusFilter(s.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
                    statusFilter === s.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                  )}
                >
                  {s.l}
                </button>
              ))}
            </div>
          </Card>

          {/* ── Stock levels table ── */}
          <StockLevelsTable rows={rows} loading={query.isLoading} q={search} filter={statusFilter} />
        </>
      ) : null}
    </PageShell>
  );
}

// ── Stats strip (matches new_design/inventory/page.jsx InventoryStats) ─

function InventoryStats({ rows }) {
  const stats = useMemo(() => {
    let totalUnits = 0;
    let low = 0;
    let out = 0;
    for (const r of rows) {
      const s = Number(r.stock_quantity) || 0;
      totalUnits += s;
      if (s === 0) out += 1;
      else if (r.is_low_stock) low += 1;
    }
    return { totalUnits, low, out, total: rows.length };
  }, [rows]);

  const cards = [
    {
      l: 'Stock on hand',
      v: fmt.num(stats.totalUnits),
      sub: `${stats.total} SKU${stats.total === 1 ? '' : 's'}`,
      tone: 'slate',
      ic: I.boxes,
    },
    {
      l: 'In stock',
      v: stats.total - stats.low - stats.out,
      sub: 'above reorder line',
      tone: 'green',
      ic: I.checkCircle,
    },
    {
      l: 'Needs attention',
      v: stats.low + stats.out,
      sub: `${stats.low} low · ${stats.out} out`,
      tone: 'amber',
      ic: I.alertTri,
    },
    {
      l: 'Pending POs',
      v: 0,
      sub: 'feature pending',
      tone: 'slate',
      ic: I.truck,
    },
  ];
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-rose-50 text-rose-600',
  };
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c, i) => (
        <Card key={i} className="p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{c.l}</p>
            <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[c.tone])}>
              <c.ic size={18} />
            </div>
          </div>
          <p
            className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums"
            style={{ letterSpacing: '-0.02em' }}
          >
            {c.v}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5">{c.sub}</p>
        </Card>
      ))}
    </div>
  );
}

// ── Stock table (matches StockLevelsTable in new_design/inventory/page.jsx) ─

function StockLevelsTable({ rows, loading, q, filter }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Product
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Category
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                Stock
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <EmptyRow colSpan={5}>Loading…</EmptyRow>
            ) : rows.length === 0 ? (
              <EmptyRow colSpan={5}>
                {q || filter !== 'all'
                  ? 'No products match the filters.'
                  : 'No products yet. Add some on the Products page.'}
              </EmptyRow>
            ) : (
              rows.map((r) => {
                const stock = Number(r.stock_quantity) || 0;
                const status = stockStatus(r);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/60 cursor-pointer">
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductSwatch image={r.image_url} />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 text-sm truncate">{r.name}</p>
                          <p className="font-mono text-[10px] text-slate-500">{r.sku || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      {r.category?.name ? (
                        <Badge tone="slate" size="sm">
                          {r.category.name}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 align-middle text-right">
                      <p
                        className={cn(
                          'font-mono font-bold tabular-nums',
                          status === 'out'
                            ? 'text-rose-600'
                            : status === 'low'
                              ? 'text-amber-600'
                              : 'text-slate-900',
                        )}
                      >
                        {stock}
                      </p>
                      {r.low_stock_threshold != null ? (
                        <p className="text-[9px] font-mono text-slate-400">reorder {r.low_stock_threshold}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <StatusBadge status={status} />
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <button
                        type="button"
                        className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center"
                      >
                        <I.moreV size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ── Helpers ──────────────────────────────────────────────────────

function stockStatus(r) {
  const stock = Number(r.stock_quantity) || 0;
  if (stock === 0) return 'out';
  if (r.is_low_stock) return 'low';
  return 'in';
}

function StatusBadge({ status }) {
  if (status === 'in') {
    return (
      <Badge tone="green" size="sm">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> In stock
      </Badge>
    );
  }
  if (status === 'low') {
    return (
      <Badge tone="amber" size="sm">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Low
      </Badge>
    );
  }
  return (
    <Badge tone="red" size="sm">
      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Out
    </Badge>
  );
}

function ProductSwatch({ image }) {
  return (
    <div className="w-9 h-9 rounded-md bg-slate-100 overflow-hidden shrink-0">
      {image ? (
        <img src={image} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-300">
          <I.image size={15} />
        </div>
      )}
    </div>
  );
}

function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-slate-400">
        {children}
      </td>
    </tr>
  );
}
