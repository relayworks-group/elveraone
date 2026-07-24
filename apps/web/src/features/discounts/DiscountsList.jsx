import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { statusOf } from '@/lib/queries/discount-code';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { I } from '@/components/ui/icon';
import { ConfirmModal } from '../products/ConfirmModal';
import { DiscountActionsMenu } from './DiscountActionsMenu';

export const DISCOUNT_TYPES = {
  percentage: { label: 'Percentage off', icon: 'tag', fmt: (v) => `${Number(v) || 0}% off` },
  fixed: { label: 'Fixed amount off', icon: 'dollar', fmt: (v) => `$${Number(v) || 0} off` },
  free_shipping: { label: 'Free shipping', icon: 'truck', fmt: () => 'Free shipping' },
  bogo: { label: 'Buy one get one', icon: 'pkg', fmt: () => 'Buy 1 get 1' },
  free_gift: { label: 'Free gift', icon: 'gift', fmt: () => 'Free gift' },
};

export const STATUS_TONES = {
  active: { tone: 'green', label: 'Active', dot: 'bg-emerald-500' },
  scheduled: { tone: 'blue', label: 'Scheduled', dot: 'bg-blue-500' },
  expired: { tone: 'slate', label: 'Expired', dot: 'bg-slate-400' },
  draft: { tone: 'amber', label: 'Draft', dot: 'bg-amber-500' },
};

function fmtDate(d) {
  if (!d) return null;
  // DATEONLY → 'YYYY-MM-DD'. Parse as local-midnight to avoid TZ drift.
  const dt = typeof d === 'string' ? new Date(`${d}T00:00:00`) : new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short' }).format(dt);
}

export function DiscountsList({ discounts, query, onCreate, onOpen, onBulkDelete }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState([]);
  // null | 'bulk' | discount object — same shape as the products list confirm
  const [confirmDelete, setConfirmDelete] = useState(null);

  const decorated = useMemo(() => discounts.map((d) => ({ ...d, _status: statusOf(d) })), [discounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decorated.filter((d) => {
      if (q && !`${d.code || ''} ${d.name || ''}`.toLowerCase().includes(q)) return false;
      if (status !== 'all' && d._status !== status) return false;
      return true;
    });
  }, [decorated, search, status]);

  const counts = useMemo(() => {
    const c = { all: decorated.length, active: 0, scheduled: 0, draft: 0, expired: 0 };
    for (const d of decorated) c[d._status] = (c[d._status] || 0) + 1;
    return c;
  }, [decorated]);

  const isBulk = confirmDelete === 'bulk';
  const singleTarget = confirmDelete && confirmDelete !== 'bulk' ? confirmDelete : null;

  const handleConfirmDelete = async () => {
    if (isBulk) {
      setConfirmDelete(null);
      await onBulkDelete?.(selected);
      setSelected([]);
    } else if (singleTarget) {
      setConfirmDelete(null);
      await onBulkDelete?.([singleTarget.id]);
    }
  };

  return (
    <PageShell
      title="Discounts"
      subtitle="Codes, promotions and automatic discounts across counter, storefront and wholesale."
      actions={
        <>
          <Button size="md" variant="outline" disabled title="Coming soon">
            <I.download size={14} /> Export
          </Button>
          <Button size="md" variant="primary" onClick={onCreate}>
            <I.plus size={14} /> Create discount
          </Button>
        </>
      }
    >
      <DiscountStats discounts={decorated} loading={query.isLoading} />

      {selected.length > 0 && (
        <BulkBar
          selected={selected}
          discounts={decorated}
          onClear={() => setSelected([])}
          onDelete={() => setConfirmDelete('bulk')}
        />
      )}

      <DiscountFilters
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        counts={counts}
      />

      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : query.isError ? (
        <Card className="p-8 text-center">
          <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load discounts</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <I.tag size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            {decorated.length === 0 ? 'No discounts yet' : 'No discounts match these filters'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {decorated.length === 0
              ? 'Create your first discount code to drive traffic and reward customers.'
              : 'Try clearing the search or selecting a different status.'}
          </p>
          {decorated.length === 0 ? (
            <Button size="sm" variant="primary" onClick={onCreate}>
              <I.plus size={14} /> Create discount
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
            >
              Clear filters
            </Button>
          )}
        </Card>
      ) : (
        <DiscountsTable
          rows={filtered}
          selected={selected}
          setSelected={setSelected}
          onOpen={onOpen}
          onRowDelete={(d) => setConfirmDelete(d)}
        />
      )}

      {query.hasNextPage && (
        <div className="flex justify-center pt-2">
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

      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title={
          isBulk
            ? `Delete ${selected.length} discount${selected.length === 1 ? '' : 's'}?`
            : `Delete "${singleTarget?.code || 'this discount'}"?`
        }
        description="This cannot be undone. Existing redemptions keep their data, but the code can no longer be used."
        confirmLabel="Delete"
        tone="red"
      />
    </PageShell>
  );
}

// ── BulkBar ─────────────────────────────────────────────────────────────
function BulkBar({ selected, discounts, onClear, onDelete }) {
  const selectedRows = discounts.filter((d) => selected.includes(d.id));
  const totalUsed = selectedRows.reduce((s, d) => s + (Number(d.times_used) || 0), 0);

  return (
    <Card className="p-0 overflow-hidden border-slate-300">
      <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50/60 border-b border-slate-200 flex-wrap">
        <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-900 text-white text-xs font-semibold">
          <I.check size={11} /> {selected.length} selected
        </span>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 h-7 px-2 rounded-md hover:bg-slate-100"
          title="Clear selection"
        >
          <I.x size={11} /> Clear
        </button>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <BulkAction icon={I.trash} label="Delete" danger onClick={onDelete} />
        <div className="flex-1" />
        <span className="text-[11px] text-slate-500 hidden md:inline">
          Total redemptions:{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {totalUsed.toLocaleString()}
          </span>
        </span>
      </div>
    </Card>
  );
}

function BulkAction({ icon: Ic, label, danger, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium transition-colors',
        danger ? 'text-red-700 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100',
      )}
    >
      <Ic size={11} /> {label}
    </button>
  );
}

// ── Stat strip ──────────────────────────────────────────────────────────
function DiscountStats({ discounts, loading }) {
  const active = discounts.filter((d) => d._status === 'active').length;
  const totalUsed = discounts.reduce((s, d) => s + (Number(d.times_used) || 0), 0);
  // `revenue` lives in the future order module — show — for now.
  const cards = [
    {
      l: 'Active codes',
      v: loading ? '…' : active,
      sub: `${discounts.length} total`,
      tone: 'green',
      ic: I.tag,
    },
    {
      l: 'Total redemptions',
      v: loading ? '…' : totalUsed.toLocaleString(),
      sub: 'across all codes',
      tone: 'slate',
      ic: I.checkCircle,
    },
    {
      l: 'Revenue with discount',
      v: '—',
      sub: 'available once orders ship',
      tone: 'slate',
      ic: I.trend,
    },
    {
      l: 'Avg. order with code',
      v: '—',
      sub: 'available once orders ship',
      tone: 'slate',
      ic: I.dollar,
    },
  ];
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c) => (
        <Card key={c.l} className="p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{c.l}</p>
            <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[c.tone])}>
              <c.ic size={18} />
            </div>
          </div>
          <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">
            {c.v}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5">{c.sub}</p>
        </Card>
      ))}
    </div>
  );
}

// ── Filters ─────────────────────────────────────────────────────────────
function DiscountFilters({ search, setSearch, status, setStatus, counts }) {
  const statuses = [
    { id: 'all', l: 'All' },
    { id: 'active', l: 'Active' },
    { id: 'scheduled', l: 'Scheduled' },
    { id: 'draft', l: 'Drafts' },
    { id: 'expired', l: 'Expired' },
  ];
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or name…"
            className="pl-9 h-9"
          />
        </div>
      </div>
      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
        {statuses.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStatus(s.id)}
            className={cn(
              'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
              status === s.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
            )}
          >
            {s.l}
            <span
              className={cn(
                'text-[10px] font-mono px-1 rounded',
                status === s.id ? 'bg-white/20' : 'text-slate-400',
              )}
            >
              {counts[s.id] ?? 0}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

// ── Table ───────────────────────────────────────────────────────────────
function DiscountsTable({ rows, selected = [], setSelected, onOpen, onRowDelete }) {
  const toggleAll = () => {
    if (selected.length === rows.length) setSelected([]);
    else setSelected(rows.map((d) => d.id));
  };
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allChecked = rows.length > 0 && selected.length === rows.length;

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <th className="w-10 px-4 py-2.5">
                <Checkbox checked={allChecked} onCheckedChange={toggleAll} />
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Code
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Type
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Audience
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Schedule
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                Used
              </th>
              <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="w-10 px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((d) => {
              const tt = DISCOUNT_TYPES[d.type] || DISCOUNT_TYPES.percentage;
              const s = STATUS_TONES[d._status] || STATUS_TONES.draft;
              const used = Number(d.times_used) || 0;
              const usageLimit = d.usage_limit ? Number(d.usage_limit) : null;
              const usagePct = usageLimit ? Math.min(100, Math.round((used / usageLimit) * 100)) : null;
              const starts = fmtDate(d.start_date);
              const expires = fmtDate(d.expiry_date);
              const isSel = selected.includes(d.id);
              return (
                <tr
                  key={d.id}
                  onClick={() => onOpen(d)}
                  className={cn(
                    'cursor-pointer transition-colors',
                    isSel ? 'bg-blue-50/40 hover:bg-blue-50/60' : 'hover:bg-slate-50/60',
                  )}
                >
                  <td className="px-4 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={isSel} onCheckedChange={() => toggle(d.id)} />
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-sm font-bold text-slate-900 tracking-wide bg-slate-100 px-2 py-0.5 rounded">
                          {d.code}
                        </span>
                        {d.trigger === 'automatic' && (
                          <Badge tone="purple" size="xs">
                            <I.sparkle size={9} /> Auto
                          </Badge>
                        )}
                      </div>
                      {d.name && (
                        <p className="text-[11px] text-slate-500 mt-1 truncate max-w-[260px]">{d.name}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <p className="text-sm font-semibold text-slate-900 tabular-nums">{tt.fmt(d.value)}</p>
                    {Number(d.minimum_order) > 0 && (
                      <p className="text-[10px] text-slate-500 mt-0.5">min ${Number(d.minimum_order)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <span className="text-xs text-slate-700">{d.customer_segment || 'All customers'}</span>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <p className="text-xs text-slate-700 tabular-nums">
                      {starts || 'No start'} → {expires || 'No expiry'}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-middle text-right">
                    <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                      {used.toLocaleString()}
                    </p>
                    {usagePct !== null && (
                      <div className="flex items-center justify-end gap-1.5 mt-1">
                        <div className="w-12 h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              usagePct >= 80 ? 'bg-amber-500' : 'bg-slate-700',
                            )}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-slate-400 font-mono">{usagePct}%</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <Badge tone={s.tone} size="sm">
                      <span className={cn('w-1.5 h-1.5 rounded-full', s.dot)} /> {s.label}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                    <DiscountActionsMenu onEdit={() => onOpen(d)} onDelete={() => onRowDelete?.(d)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
