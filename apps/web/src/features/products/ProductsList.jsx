import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useCategories } from '@/lib/queries/category';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';
import { ProductSwatch } from './ProductSwatch';
import { ProductImageCarousel } from './ProductImageCarousel';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { RowActionsMenu } from './RowActionsMenu';
import { TagBadgeList } from './TagInput';
import { ChannelChips } from './Channels';
import { SUGGESTED_TAGS, channelCount, isLive, stockStatus } from './constants';

export function ProductsList({ products, query, onCreate, onEdit, onBulkDelete, onBulkUpdate }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const categoriesQ = useCategories(workspaceId);
  const categories = categoriesQ.data || [];

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [tag, setTag] = useState('all');
  const [view, setView] = useState('table');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null); // null | 'bulk'

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q) {
        const tagBlob = Array.isArray(p.tags) ? p.tags.join(' ') : '';
        const hay = `${p.name || ''} ${p.sku || ''} ${tagBlob}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== 'all' && p.category_id !== category) return false;
      if (tag !== 'all') {
        const tags = Array.isArray(p.tags) ? p.tags : [];
        if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return false;
      }
      const s = stockStatus(p);
      // Status uses channel-based liveness now. Untracked is a distinct state.
      if (status === 'live' && !isLive(p)) return false;
      if (status === 'draft' && isLive(p)) return false;
      if (status === 'low' && s !== 'low') return false;
      if (status === 'out' && s !== 'out') return false;
      if (status === 'untracked' && s !== 'untracked') return false;
      return true;
    });
  }, [products, search, status, category, tag]);

  const isBulk = confirmDelete === 'bulk';
  const singleTarget = confirmDelete && confirmDelete !== 'bulk' ? confirmDelete : null;

  const handleConfirmDelete = async () => {
    if (isBulk) {
      setConfirmDelete(null);
      await onBulkDelete(selected);
      setSelected([]);
    } else if (singleTarget) {
      setConfirmDelete(null);
      await onBulkDelete([singleTarget.id]);
    }
  };

  return (
    <>
      <PageShell
        title="Products"
        subtitle="Manage your product catalogue and inventory across counter, online and wholesale."
        actions={
          <>
            <Button size="md" variant="outline" disabled title="Coming soon">
              <I.download size={14} /> Export
            </Button>
            <Button size="md" variant="outline" disabled title="Coming soon">
              <I.upload size={14} /> Import CSV
            </Button>
            <Button size="md" variant="primary" onClick={onCreate}>
              <I.plus size={14} /> Manually add product
            </Button>
          </>
        }
      >
        <StatStrip products={products} status={status} setStatus={setStatus} loading={query.isLoading} />

        {selected.length > 0 && (
          <BulkBar
            selected={selected}
            products={products}
            onClear={() => setSelected([])}
            onApply={async (patch) => {
              await onBulkUpdate(selected, patch);
              setSelected([]);
            }}
            onDelete={() => setConfirmDelete('bulk')}
          />
        )}

        <FilterBar
          search={search}
          setSearch={setSearch}
          status={status}
          setStatus={setStatus}
          category={category}
          setCategory={setCategory}
          categories={categories}
          tag={tag}
          setTag={setTag}
          view={view}
          setView={setView}
          count={filtered.length}
          total={products.length}
        />

        {query.isLoading ? (
          <LoadingState view={view} />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} />
        ) : filtered.length === 0 ? (
          <Card className="p-12">
            <EmptyState
              hasFilters={!!search.trim() || status !== 'all' || category !== 'all' || tag !== 'all'}
              onCreate={onCreate}
              onClear={() => {
                setSearch('');
                setStatus('all');
                setCategory('all');
                setTag('all');
              }}
            />
          </Card>
        ) : view === 'table' ? (
          <ProductsTable
            products={filtered}
            categories={categories}
            selected={selected}
            setSelected={setSelected}
            onEdit={onEdit}
            onRowDelete={(p) => setConfirmDelete(p)}
            onRowEdit={(id, patch) => onBulkUpdate([id], patch)}
          />
        ) : (
          <ProductsGrid
            products={filtered}
            selected={selected}
            setSelected={setSelected}
            onEdit={onEdit}
            onRowDelete={(p) => setConfirmDelete(p)}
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
      </PageShell>

      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title={
          isBulk
            ? `Delete ${selected.length} product${selected.length === 1 ? '' : 's'}?`
            : `Delete "${singleTarget?.name || 'this product'}"?`
        }
        description="This cannot be undone. Historical orders and invoices that reference this product will keep their data."
        confirmLabel="Delete"
        tone="red"
      />
    </>
  );
}

// ── StatStrip ─────────────────────────────────────────────────────────────
// Four cards: Total / Live / Low / Out. No cost-based metrics — cost lives in POs.
function StatStrip({ products, status, setStatus, loading }) {
  const total = products.length;
  const live = products.filter((p) => isLive(p));
  const liveN = live.length;
  const tracked = products.filter((p) => p.track_inventory);
  const lowItems = tracked.filter((p) => stockStatus(p) === 'low');
  const outItems = tracked.filter((p) => stockStatus(p) === 'out');
  const low = lowItems.length;
  const out = outItems.length;
  const livePct = total > 0 ? Math.round((liveN / total) * 100) : 0;

  const onWebsite = products.filter((p) => p.visible_website).length;
  const onPos = products.filter((p) => p.visible_pos).length;
  const onWholesale = products.filter((p) => p.visible_wholesale).length;
  const channelSum = onWebsite + onPos + onWholesale || 1;

  // Stock-value of low/out at *retail* — cost is no longer a product field.
  const lowValue = lowItems.reduce((s, p) => {
    const need = (p.low_stock_threshold || 0) - (p.stock_quantity || 0);
    return s + Math.max(0, need) * (Number(p.price) || 0);
  }, 0);
  const outValue = outItems.reduce((s, p) => s + (p.low_stock_threshold || 0) * (Number(p.price) || 0), 0);

  const lowNames = lowItems.slice(0, 2).map((p) => (p.name || '').split(' · ')[0]);
  const outNames = outItems.slice(0, 2).map((p) => (p.name || '').split(' · ')[0]);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <StatCard
        label="Total products"
        value={loading ? '…' : total}
        sub={total === 1 ? 'product' : 'products'}
        icon={I.pkg}
        active={status === 'all'}
        onClick={() => setStatus('all')}
      >
        <p className="text-[10px] font-mono text-slate-400 mt-1">{tracked.length} tracked</p>
      </StatCard>

      <StatCard
        label="Live"
        value={loading ? '…' : liveN}
        sub={`${livePct}% of catalogue`}
        icon={I.checkCircle}
        active={status === 'live'}
        onClick={() => setStatus(status === 'live' ? 'all' : 'live')}
      >
        {/* Stacked channel breakdown */}
        <div className="flex h-1 rounded-full bg-slate-100 overflow-hidden">
          <div className="bg-slate-900" style={{ width: `${(onWebsite / channelSum) * 100}%` }} />
          <div className="bg-slate-600" style={{ width: `${(onPos / channelSum) * 100}%` }} />
          <div className="bg-slate-400" style={{ width: `${(onWholesale / channelSum) * 100}%` }} />
        </div>
        <p className="text-[10px] font-mono text-slate-400 mt-1.5">
          <span className="text-slate-600">Web {onWebsite}</span> ·{' '}
          <span className="text-slate-500">POS {onPos}</span> ·{' '}
          <span className="text-slate-400">WH {onWholesale}</span>
        </p>
      </StatCard>

      <StatCard
        label="Low stock"
        value={loading ? '…' : low}
        sub={low > 0 ? 'need reorder' : 'all good'}
        icon={I.alertTri}
        active={status === 'low'}
        onClick={() => setStatus(status === 'low' ? 'all' : 'low')}
      >
        {low > 0 ? (
          <>
            <p className="text-[11px] text-slate-500 truncate">
              {lowNames.join(', ')}
              {low > lowNames.length && (
                <span className="text-slate-400 font-mono"> +{low - lowNames.length}</span>
              )}
            </p>
            {lowValue > 0 && (
              <p className="text-[10px] text-slate-500 mt-1">
                ≈{' '}
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  {fmt.money(lowValue)}
                </span>{' '}
                to restock
              </p>
            )}
          </>
        ) : (
          <p className="text-[10px] font-mono text-slate-400">All SKUs above reorder line</p>
        )}
      </StatCard>

      <StatCard
        label="Out of stock"
        value={loading ? '…' : out}
        sub={out > 0 ? 'lost sales risk' : 'fully stocked'}
        icon={I.alertCircle}
        active={status === 'out'}
        onClick={() => setStatus(status === 'out' ? 'all' : 'out')}
      >
        {out > 0 ? (
          <>
            <p className="text-[11px] text-slate-500 truncate">
              {outNames.join(', ')}
              {out > outNames.length && (
                <span className="text-slate-400 font-mono"> +{out - outNames.length}</span>
              )}
            </p>
            {outValue > 0 && (
              <p className="text-[10px] text-slate-500 mt-1">
                ≈{' '}
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  {fmt.money(outValue)}
                </span>{' '}
                revenue at risk
              </p>
            )}
          </>
        ) : (
          <p className="text-[10px] font-mono text-slate-400">Nothing flagged out of stock</p>
        )}
      </StatCard>
    </div>
  );
}

function StatCard({ label, value, sub, icon: Ic, active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative text-left rounded-xl border p-4 transition-colors duration-150',
        active ? 'bg-slate-50/60 border-slate-300' : 'bg-white border-slate-200 hover:border-slate-300',
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
          <Ic size={18} />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <p
          className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums"
          style={{ letterSpacing: '-0.02em' }}
        >
          {value}
        </p>
        {sub && <span className="text-[11px] text-slate-500 leading-tight">{sub}</span>}
      </div>
      {children && <div className="mt-2.5">{children}</div>}
    </button>
  );
}

// ── FilterBar (search + status chips + view toggle) ───────────────────────
function FilterBar({
  search,
  setSearch,
  status,
  setStatus,
  category,
  setCategory,
  categories,
  tag,
  setTag,
  view,
  setView,
  count,
  total,
}) {
  const statuses = [
    { id: 'all', l: 'All' },
    { id: 'live', l: 'Live' },
    { id: 'draft', l: 'Draft' },
    { id: 'low', l: 'Low stock' },
    { id: 'out', l: 'Out of stock' },
    { id: 'untracked', l: 'Untracked' },
  ];
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU or tag…"
            className="pl-9 h-9"
          />
        </div>
        <NativeSelect
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-40 [&_select]:h-9"
        >
          <option value="all">All categories</option>
          {(categories || []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={tag} onChange={(e) => setTag(e.target.value)} className="w-36 [&_select]:h-9">
          <option value="all">All tags</option>
          {SUGGESTED_TAGS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </NativeSelect>
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-slate-200 bg-slate-50 h-9">
          <button
            type="button"
            onClick={() => setView('table')}
            className={cn(
              'px-2.5 h-8 rounded-md flex items-center gap-1.5 text-xs font-medium transition-colors',
              view === 'table'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                : 'text-slate-500',
            )}
          >
            <I.list size={13} /> Table
          </button>
          <button
            type="button"
            onClick={() => setView('grid')}
            className={cn(
              'px-2.5 h-8 rounded-md flex items-center gap-1.5 text-xs font-medium transition-colors',
              view === 'grid'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                : 'text-slate-500',
            )}
          >
            <I.layoutGrid size={13} /> Grid
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
        {statuses.map((s) => {
          const active = s.id === status;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatus(s.id)}
              className={cn(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              {s.l}
            </button>
          );
        })}
        <span className="text-xs text-slate-500 ml-auto pl-2">
          {count} of {total}
        </span>
      </div>
    </Card>
  );
}

// ── BulkBar (selection actions) ───────────────────────────────────────────
function BulkBar({ selected, products, onClear, onApply, onDelete }) {
  const selectedProducts = products.filter((p) => selected.includes(p.id));
  const allLive = selectedProducts.every((p) => isLive(p));
  const allHidden = selectedProducts.every((p) => !isLive(p));
  const stockValue = selectedProducts.reduce(
    (s, p) => s + (Number(p.price) || 0) * (p.stock_quantity || 0),
    0,
  );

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
        {!allLive && (
          <BulkAction
            icon={I.checkCircle}
            label="Publish"
            onClick={() => onApply({ visible_website: true, visible_pos: true })}
          />
        )}
        {!allHidden && (
          <BulkAction
            icon={I.eyeOff}
            label="Unpublish"
            onClick={() =>
              onApply({
                visible_website: false,
                visible_pos: false,
                visible_wholesale: false,
              })
            }
          />
        )}
        <BulkAction icon={I.trash} label="Delete" danger onClick={onDelete} />
        <div className="flex-1" />
        <span className="text-[11px] text-slate-500 hidden md:inline">
          Stock value:{' '}
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {fmt.moneyFull(stockValue)}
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

// ── Table view ────────────────────────────────────────────────────────────
// Columns: SKU · Product · Category · Tags · Stock · Retail · Channels.
// Channel chips are click-to-toggle (when an onRowEdit callback is supplied),
// Stock is locked when tracked.
function ProductsTable({ products, categories = [], selected, setSelected, onEdit, onRowDelete, onRowEdit }) {
  const catNameById = new Map(categories.map((c) => [c.id, c.name]));
  const toggleAll = () => {
    if (selected.length === products.length) setSelected([]);
    else setSelected(products.map((p) => p.id));
  };
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allChecked = products.length > 0 && selected.length === products.length;

  const flipChannel = (p, field, on) => {
    if (!onRowEdit) return;
    onRowEdit(p.id, { [field]: on });
  };

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <th className="w-10 px-4 py-2.5">
                <Checkbox checked={allChecked} onCheckedChange={toggleAll} />
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                SKU
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Product
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Category
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Tags
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Stock
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                Retail
              </th>
              <th className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Channels
              </th>
              <th className="w-10 px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => {
              const isSel = selected.includes(p.id);
              const status = stockStatus(p);
              const retail = Number(p.price) || 0;
              return (
                <tr
                  key={p.id}
                  className={cn(
                    'py-3 transition-colors',
                    isSel ? 'bg-blue-50/40 hover:bg-blue-50/60' : 'hover:bg-slate-50/60',
                  )}
                >
                  <td className="px-4 align-middle">
                    <Checkbox checked={isSel} onCheckedChange={() => toggle(p.id)} />
                  </td>
                  <td className="px-3 align-middle cursor-pointer" onClick={() => onEdit(p)}>
                    <span className="font-mono text-xs text-slate-500">{p.sku || '—'}</span>
                  </td>
                  <td className="px-3 align-middle cursor-pointer" onClick={() => onEdit(p)}>
                    <div className="flex items-center gap-3 min-w-0 py-2">
                      <ProductSwatch product={p} size="sm" />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 text-sm truncate">{p.name}</p>
                        {p.description && (
                          <p className="text-xs text-slate-500 truncate max-w-md">{p.description}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 align-middle cursor-pointer" onClick={() => onEdit(p)}>
                    {p.category_id && catNameById.has(p.category_id) ? (
                      <Badge tone="slate" size="sm">
                        {catNameById.get(p.category_id)}
                      </Badge>
                    ) : (
                      <span className="text-slate-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-3 align-middle cursor-pointer" onClick={() => onEdit(p)}>
                    <TagBadgeList tags={p.tags || []} />
                  </td>
                  <td className="px-3 align-middle cursor-pointer" onClick={() => onEdit(p)}>
                    {status === 'untracked' ? (
                      <span className="text-[11px] text-slate-400 italic">Not tracked</span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className={cn(
                            'font-mono font-semibold text-sm tabular-nums',
                            status === 'out'
                              ? 'text-red-600'
                              : status === 'low'
                                ? 'text-amber-600'
                                : 'text-slate-700',
                          )}
                          title="Adjust via PO or Invoice"
                        >
                          {p.stock_quantity ?? 0}
                        </span>
                        {p.low_stock_threshold != null && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            / {p.low_stock_threshold}
                          </span>
                        )}
                        <I.lock size={9} className="text-slate-300" />
                        {status === 'low' && (
                          <Badge tone="amber" size="xs">
                            Low
                          </Badge>
                        )}
                        {status === 'out' && (
                          <Badge tone="red" size="xs">
                            Out
                          </Badge>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-3 align-middle text-right cursor-pointer" onClick={() => onEdit(p)}>
                    <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                      ${retail.toFixed(2)}
                    </span>
                    {p.sale_price != null && (
                      <p className="text-[10px] text-orange-600 font-mono tabular-nums">
                        Sale ${Number(p.sale_price).toFixed(2)}
                      </p>
                    )}
                  </td>
                  <td className="px-3 align-middle">
                    <ChannelChips product={p} onToggle={(field, on) => flipChannel(p, field, on)} />
                  </td>
                  <td className="px-3 align-middle" onClick={(e) => e.stopPropagation()}>
                    <RowActionsMenu onEdit={() => onEdit(p)} onDelete={() => onRowDelete(p)} />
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

// ── Grid view ─────────────────────────────────────────────────────────────
// Card per product. No cost/margin footer (cost lives in POs). Footer row
// shows category + channel count.
function ProductsGrid({ products, selected, setSelected, onEdit, onRowDelete }) {
  const toggle = (id, e) => {
    e?.stopPropagation();
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {products.map((p) => {
        const status = stockStatus(p);
        const isSel = selected.includes(p.id);
        const retail = Number(p.price) || 0;
        const chCount = channelCount(p);
        return (
          <Card
            key={p.id}
            onClick={() => onEdit(p)}
            className={cn(
              'p-0 overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md group',
              isSel && 'ring-2 ring-blue-500',
            )}
          >
            <div className="relative">
              <ProductImageCarousel product={p} rounded="rounded-none rounded-t-xl" />
              <button
                type="button"
                onClick={(e) => toggle(p.id, e)}
                className={cn(
                  'absolute top-2 left-2 w-6 h-6 rounded-md flex items-center justify-center transition-all',
                  isSel
                    ? 'bg-blue-600 text-white opacity-100'
                    : 'bg-white/90 text-slate-700 opacity-0 group-hover:opacity-100',
                )}
                aria-label={isSel ? 'Deselect' : 'Select'}
              >
                {isSel ? <I.check size={12} /> : <span className="w-3 h-3 border border-slate-400 rounded" />}
              </button>
              <div className="absolute top-2 right-2 flex items-center gap-1">
                {chCount === 0 && (
                  <Badge tone="slate" size="xs">
                    Hidden
                  </Badge>
                )}
                {status === 'low' && (
                  <Badge tone="amber" size="xs">
                    Low
                  </Badge>
                )}
                {status === 'out' && (
                  <Badge tone="red" size="xs">
                    Out
                  </Badge>
                )}
                {p.sale_price != null && (
                  <Badge tone="orange" size="xs">
                    Sale
                  </Badge>
                )}
              </div>
              {p.sku && (
                <div className="absolute bottom-2 left-2">
                  <span className="font-mono text-[9px] text-white/90 bg-black/30 backdrop-blur px-1.5 py-0.5 rounded">
                    {p.sku}
                  </span>
                </div>
              )}
              <div
                className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity bg-white/90 backdrop-blur rounded-md"
                onClick={(e) => e.stopPropagation()}
              >
                <RowActionsMenu onEdit={() => onEdit(p)} onDelete={() => onRowDelete(p)} />
              </div>
            </div>
            <div className="p-3">
              <h3 className="text-sm font-semibold text-slate-900 line-clamp-1 leading-tight">{p.name}</h3>
              <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 mb-2 leading-snug">
                {p.description || ' '}
              </p>
              {Array.isArray(p.tags) && p.tags.length > 0 && (
                <div className="mb-2">
                  <TagBadgeList tags={p.tags} max={3} />
                </div>
              )}
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">Retail</p>
                  <div className="flex items-baseline gap-1.5">
                    <p className="font-bold text-base text-slate-900 tabular-nums">
                      ${(p.sale_price != null ? Number(p.sale_price) : retail).toFixed(2)}
                    </p>
                    {p.sale_price != null && retail > Number(p.sale_price) && (
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums line-through">
                        ${retail.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">Stock</p>
                  {status === 'untracked' ? (
                    <p className="text-xs text-slate-300">Not tracked</p>
                  ) : (
                    <p
                      className={cn(
                        'font-mono font-semibold text-sm tabular-nums',
                        status === 'out'
                          ? 'text-red-600'
                          : status === 'low'
                            ? 'text-amber-600'
                            : 'text-slate-700',
                      )}
                    >
                      {p.stock_quantity ?? 0}
                      {p.low_stock_threshold != null && (
                        <span className="text-[10px] text-slate-400">/{p.low_stock_threshold}</span>
                      )}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-500">{p.track_inventory ? 'Tracked' : 'Untracked'}</span>
                <span
                  className={cn(
                    chCount === 3 ? 'text-emerald-600' : chCount > 0 ? 'text-slate-600' : 'text-slate-400',
                  )}
                >
                  {chCount === 0
                    ? 'No channels'
                    : chCount === 3
                      ? 'All channels'
                      : `${chCount} channel${chCount === 1 ? '' : 's'}`}
                </span>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

// ── States ────────────────────────────────────────────────────────────────
function LoadingState({ view }) {
  if (view === 'grid') {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Card key={i} className="overflow-hidden">
            <div className="aspect-square bg-slate-100 animate-pulse" />
            <div className="p-3 space-y-2">
              <div className="h-2.5 bg-slate-100 rounded w-1/3 animate-pulse" />
              <div className="h-3.5 bg-slate-100 rounded w-3/4 animate-pulse" />
            </div>
          </Card>
        ))}
      </div>
    );
  }
  return (
    <Card className="p-12 flex items-center justify-center text-slate-400">
      <I.refresh size={20} className="animate-spin" />
    </Card>
  );
}

function ErrorState({ message }) {
  return (
    <Card className="p-8 text-center">
      <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
      <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load products</p>
      <p className="text-xs text-slate-500 mt-1">{message || 'Try refreshing the page.'}</p>
    </Card>
  );
}

function EmptyState({ hasFilters, onCreate, onClear }) {
  if (hasFilters) {
    return (
      <div className="text-center">
        <I.search size={28} className="text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-900">No products match these filters</p>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Try clearing your filters or adjusting your search.
        </p>
        <Button size="sm" variant="outline" onClick={onClear}>
          Clear filters
        </Button>
      </div>
    );
  }
  return (
    <div className="text-center">
      <I.pkg size={28} className="text-slate-300 mx-auto mb-3" />
      <p className="text-sm font-semibold text-slate-900">No products yet</p>
      <p className="text-xs text-slate-500 mt-1 mb-4">
        Raise a purchase order to bring in tracked products, or add an untracked one manually.
      </p>
      <Button size="sm" variant="primary" onClick={onCreate}>
        <I.plus size={14} /> Manually add product
      </Button>
    </div>
  );
}
