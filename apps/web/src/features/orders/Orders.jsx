import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PageShell } from '@/components/ui/page-shell';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect } from '@/components/ui/native-select';
import { Avatar } from '@/components/ui/avatar';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useOrders, useOrder } from '@/lib/queries/order';

// Orders — list + detail. Visual language pulled from
// new_design/orders/list.jsx + app.jsx + detail.jsx:
//   - stat strip with coloured-icon-box StatCards (NOT clickable filter)
//   - filter card with search + channel dropdown + Export, plus
//     status pills BELOW with count chips
//   - table with checkbox column, Avatar in customer cell, channel
//     column with icon, two separate badge columns for Payment +
//     Fulfilment, chev-right open button
//   - bulk-action bar appears above the table when rows are selected
//
// Backend caveats: our Order status is a single enum (pending/paid/
// cancelled/refunded/failed) — the design splits Payment + Fulfilment
// into two columns. We derive both from `status`: Payment from
// status-as-is, Fulfilment from a simple rule (paid → Unfulfilled
// pending action, etc.). Once a separate fulfilment field ships, the
// derivation is a one-line change.

export function Orders() {
  const { id } = useParams();
  return id ? <OrderDetail id={id} /> : <OrdersList />;
}

// ── Derivations ───────────────────────────────────────────────────

const CHANNEL_META = {
  storefront: { label: 'Online', icon: 'store' },
  pos: { label: 'POS', icon: 'printer' },
  wholesale: { label: 'Wholesale', icon: 'building' },
};

function paymentMeta(s) {
  // Map our local Order.status -> a payment-state badge.
  if (s === 'paid') return { label: 'Paid', tone: 'green' };
  if (s === 'pending') return { label: 'Pending', tone: 'amber' };
  if (s === 'refunded') return { label: 'Refunded', tone: 'slate' };
  if (s === 'failed') return { label: 'Failed', tone: 'red' };
  if (s === 'cancelled') return { label: 'Cancelled', tone: 'slate' };
  return { label: s || '—', tone: 'slate' };
}

function fulfilMeta(o) {
  // Until a real fulfilment field ships, derive from status. Paid
  // orders are "Unfulfilled" by default; refunded/cancelled don't
  // ship; we don't have a "delivered" signal yet.
  const s = o.status;
  if (s === 'paid') return { label: 'Unfulfilled', tone: 'amber' };
  if (s === 'pending') return { label: 'On hold', tone: 'slate' };
  if (s === 'refunded' || s === 'cancelled') return { label: '—', tone: 'slate' };
  if (s === 'failed') return { label: '—', tone: 'slate' };
  return { label: '—', tone: 'slate' };
}

function ref(id) {
  return id.slice(-8).toUpperCase();
}

// ── List ──────────────────────────────────────────────────────────

function OrdersList() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [channel, setChannel] = useState('all');
  const [selected, setSelected] = useState([]);

  const filters = useMemo(() => ({ q: q || undefined, limit: 100 }), [q]);
  const query = useOrders(workspaceId, filters);
  const allRows = useMemo(() => query.data?.rows || [], [query.data]);

  const filtered = useMemo(() => {
    let xs = allRows;
    if (channel !== 'all') xs = xs.filter((o) => o.channel === channel);
    if (status !== 'all') xs = xs.filter((o) => o.status === status);
    return xs;
  }, [allRows, channel, status]);

  const stats = useMemo(() => {
    let paidRevenue = 0;
    let pendingValue = 0;
    const open = [];
    const unfulfilled = [];
    for (const o of allRows) {
      if (o.status === 'paid') {
        paidRevenue += Number(o.total) || 0;
        unfulfilled.push(o);
        open.push(o);
      } else if (o.status === 'pending') {
        pendingValue += Number(o.total) || 0;
        open.push(o);
      }
    }
    return { paidRevenue, pendingValue, open, unfulfilled, total: allRows.length };
  }, [allRows]);

  const counts = useMemo(() => {
    const c = { all: allRows.length };
    for (const o of allRows) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [allRows]);

  const allChecked = filtered.length > 0 && selected.length === filtered.length;
  const toggleAll = () => setSelected(allChecked ? [] : filtered.map((o) => o.id));
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <PageShell
      title="Orders"
      subtitle="Every order across online, POS and wholesale — one queue, one source of truth."
      actions={
        <>
          <Button size="md" variant="outline" disabled>
            <I.download size={14} /> Export
          </Button>
        </>
      }
    >
      {/* ── Stat strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Open orders"
          value={stats.open.length}
          sub="need action"
          tone="slate"
          icon={I.cart}
        />
        <StatCard
          label="To fulfil"
          value={stats.unfulfilled.length}
          sub="ready to pack & ship"
          tone="amber"
          icon={I.pkg}
        />
        <StatCard
          label="Revenue (paid)"
          value={fmt.money(stats.paidRevenue)}
          sub="in current view"
          tone="green"
          icon={I.dollar}
        />
        <StatCard
          label="Awaiting payment"
          value={fmt.money(stats.pendingValue)}
          sub={stats.pendingValue > 0 ? 'pending capture' : 'all settled'}
          tone="slate"
          icon={I.refresh}
        />
      </div>

      {/* ── Bulk-actions bar (appears when rows selected) ── */}
      {selected.length > 0 ? (
        <Card className="p-0 overflow-hidden border-slate-300">
          <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50/60 flex-wrap">
            <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-slate-900 text-white text-xs font-semibold">
              <I.check size={11} /> {selected.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 h-7 px-2 rounded-md hover:bg-slate-100"
            >
              <I.x size={11} /> Clear
            </button>
            <span className="w-px h-5 bg-slate-200 mx-1" />
            <BulkBtn icon={I.pkg} label="Fulfil" disabled />
            <BulkBtn icon={I.printer} label="Print packing slips" disabled />
            <BulkBtn icon={I.download} label="Export" disabled />
          </div>
        </Card>
      ) : null}

      {/* ── Filter card ── */}
      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by order #, customer or email…"
              className="pl-9 h-9"
            />
          </div>
          <NativeSelect
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="w-40 [&_select]:h-9"
          >
            <option value="all">All channels</option>
            <option value="storefront">Online</option>
            <option value="pos">POS</option>
            <option value="wholesale">Wholesale</option>
          </NativeSelect>
          <Button variant="outline" size="md" disabled>
            <I.download size={13} /> Export
          </Button>
        </div>
        <div className="flex items-center gap-1.5 mt-3 flex-wrap">
          {[
            { id: 'all', l: 'All' },
            { id: 'pending', l: 'Payment due' },
            { id: 'paid', l: 'Paid' },
            { id: 'cancelled', l: 'Cancelled' },
            { id: 'refunded', l: 'Refunded' },
            { id: 'failed', l: 'Failed' },
          ].map((s) => (
            <PillBtn key={s.id} active={status === s.id} count={counts[s.id]} onClick={() => setStatus(s.id)}>
              {s.l}
            </PillBtn>
          ))}
        </div>
      </Card>

      {/* ── Orders table ── */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/60 border-b border-slate-200">
              <tr className="text-left">
                <th className="w-10 px-4 py-2.5">
                  <Checkbox checked={allChecked} onCheckedChange={toggleAll} />
                </th>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Channel</Th>
                <Th>Placed</Th>
                <Th align="right">Items</Th>
                <Th align="right">Total</Th>
                <Th>Payment</Th>
                <Th>Fulfilment</Th>
                <th className="w-10 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {query.isLoading ? (
                <EmptyRow colSpan={10}>Loading…</EmptyRow>
              ) : filtered.length === 0 ? (
                <EmptyRow colSpan={10}>
                  {q || status !== 'all' || channel !== 'all'
                    ? 'No orders match the filters.'
                    : 'No orders yet.'}
                </EmptyRow>
              ) : (
                filtered.map((o) => {
                  const ch = CHANNEL_META[o.channel] || { label: o.channel, icon: 'store' };
                  const ChIc = I[ch.icon] || I.store;
                  const pay = paymentMeta(o.status);
                  const ful = fulfilMeta(o);
                  const isSel = selected.includes(o.id);
                  const units = o.unit_count ?? (o.items || []).reduce((s, it) => s + (it.qty || 0), 0);
                  return (
                    <tr
                      key={o.id}
                      className={cn(
                        'transition-colors',
                        isSel ? 'bg-blue-50/40 hover:bg-blue-50/60' : 'hover:bg-slate-50/60',
                      )}
                    >
                      <td className="px-4 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                        <Checkbox checked={isSel} onCheckedChange={() => toggle(o.id)} />
                      </td>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <span className="font-mono text-sm font-semibold text-slate-900">#{ref(o.id)}</span>
                      </CellLink>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={o.contact_name || o.contact_email} size={28} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate max-w-[180px]">
                              {o.contact_name || o.contact_email}
                            </p>
                            {o.contact_name ? (
                              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {o.contact_email}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </CellLink>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                          <ChIc size={12} className="text-slate-400" /> {ch.label}
                        </span>
                      </CellLink>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <p className="text-xs text-slate-700">
                          {new Date(o.created_at).toLocaleDateString('en-AU', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {new Date(o.created_at).toLocaleTimeString('en-AU', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </CellLink>
                      <CellLink align="right" onClick={() => navigate(`/orders/${o.id}`)}>
                        <span className="font-mono text-sm text-slate-700 tabular-nums">{units}</span>
                      </CellLink>
                      <CellLink align="right" onClick={() => navigate(`/orders/${o.id}`)}>
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {fmt.moneyFull(o.total, o.currency)}
                        </span>
                      </CellLink>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <Badge tone={pay.tone} size="sm">
                          {pay.label}
                        </Badge>
                      </CellLink>
                      <CellLink onClick={() => navigate(`/orders/${o.id}`)}>
                        <Badge tone={ful.tone} size="sm">
                          {ful.label}
                        </Badge>
                      </CellLink>
                      <td className="px-3 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => navigate(`/orders/${o.id}`)}
                          className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center"
                        >
                          <I.chevRight size={14} />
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
    </PageShell>
  );
}

// ── Detail ────────────────────────────────────────────────────────

function OrderDetail({ id }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const navigate = useNavigate();
  const query = useOrder(workspaceId, id);
  const order = query.data;

  if (query.isLoading) {
    return (
      <PageShell title="Order">
        <Card className="p-10 text-center text-sm text-slate-400">Loading…</Card>
      </PageShell>
    );
  }
  if (query.isError || !order) {
    return (
      <PageShell
        title="Order not found"
        actions={
          <Button size="md" variant="outline" onClick={() => navigate('/orders')}>
            <I.arrowLeft size={13} /> All orders
          </Button>
        }
      >
        <Card className="p-10 text-center text-sm text-slate-500">
          We couldn&rsquo;t find that order in this workspace.
        </Card>
      </PageShell>
    );
  }

  const pay = paymentMeta(order.status);
  const ful = fulfilMeta(order);
  const ch = CHANNEL_META[order.channel] || { label: order.channel, icon: 'store' };
  const ChIc = I[ch.icon] || I.store;
  const addr = order.shipping_address || {};

  return (
    <PageShell
      title={`Order #${ref(order.id)}`}
      subtitle={
        <>
          Placed{' '}
          {new Date(order.created_at).toLocaleString('en-AU', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </>
      }
      actions={
        <Button size="md" variant="outline" onClick={() => navigate('/orders')}>
          <I.arrowLeft size={13} /> All orders
        </Button>
      }
    >
      <div className="flex items-center gap-2 flex-wrap">
        <Badge tone={pay.tone}>Payment · {pay.label}</Badge>
        <Badge tone={ful.tone}>Fulfilment · {ful.label}</Badge>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-700">
          <ChIc size={12} className="text-slate-400" /> {ch.label}
        </span>
        {order.paid_at ? (
          <span className="text-xs text-slate-500">
            Paid{' '}
            {new Date(order.paid_at).toLocaleString('en-AU', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        ) : null}
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-4">
        <Card className="overflow-hidden p-0">
          <div className="px-4 py-2.5 border-b border-slate-100">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">Items</p>
          </div>
          <div className="divide-y divide-slate-100">
            {order.items?.map((it) => (
              <div key={it.id} className="px-4 py-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-slate-100 overflow-hidden shrink-0">
                  {it.image_url ? (
                    <img src={it.image_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <I.image size={16} />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{it.product_name}</p>
                  {it.product_sku ? (
                    <p className="font-mono text-[10px] text-slate-500">{it.product_sku}</p>
                  ) : null}
                </div>
                <span className="font-mono text-xs text-slate-500 shrink-0">×{it.qty}</span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums w-24 text-right">
                  {fmt.moneyFull(it.line_total, order.currency)}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 px-4 py-3 space-y-1.5 text-sm bg-slate-50/40">
            <Row label="Subtotal" value={fmt.moneyFull(order.subtotal, order.currency)} />
            {Number(order.discount_amount) > 0 ? (
              <Row
                label={
                  <>
                    Discount{' '}
                    {order.discount_code_snapshot?.code ? (
                      <span className="ml-1 font-mono text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-600">
                        {order.discount_code_snapshot.code}
                      </span>
                    ) : null}
                  </>
                }
                value={`−${fmt.moneyFull(order.discount_amount, order.currency)}`}
                valueClass="text-emerald-600"
              />
            ) : null}
            <Row label="Shipping" value={fmt.moneyFull(order.shipping_amount, order.currency)} />
            {Number(order.tax_amount) > 0 ? (
              <Row label="GST (included)" value={fmt.moneyFull(order.tax_amount, order.currency)} muted />
            ) : null}
            <div className="flex justify-between items-baseline pt-2 mt-1.5 border-t border-slate-200 font-semibold">
              <span>Total {order.currency}</span>
              <span className="font-mono tabular-nums">{fmt.moneyFull(order.total, order.currency)}</span>
            </div>
          </div>
        </Card>

        <aside className="space-y-4">
          <Card className="p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-2">
              Customer
            </p>
            <div className="flex items-center gap-2.5">
              <Avatar name={order.contact_name || order.contact_email} size={32} />
              <div className="min-w-0">
                <p className="text-sm text-slate-900 truncate">{order.contact_name || '—'}</p>
                <p className="text-xs text-slate-500 truncate">{order.contact_email}</p>
              </div>
            </div>
            {order.contact_phone ? (
              <p className="text-xs text-slate-500 mt-2">{order.contact_phone}</p>
            ) : null}
          </Card>

          <Card className="p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-2">
              Shipping to
            </p>
            <div className="text-sm text-slate-700 leading-relaxed">
              {addr.line1}
              {addr.line2 ? (
                <>
                  <br />
                  {addr.line2}
                </>
              ) : null}
              <br />
              {[addr.city, addr.state, addr.postcode].filter(Boolean).join(' ')}
              <br />
              {addr.country}
            </div>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}

// ── Local primitives ─────────────────────────────────────────────

function StatCard({ label, value, sub, tone = 'slate', icon: Ic }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-rose-50 text-rose-600',
    blue: 'bg-blue-50 text-blue-600',
  };
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[tone])}>
          <Ic size={18} />
        </div>
      </div>
      <p
        className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums"
        style={{ letterSpacing: '-0.02em' }}
      >
        {value}
      </p>
      <p className="text-[11px] text-slate-500 mt-1.5">{sub}</p>
    </Card>
  );
}

function PillBtn({ active, count, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
        active
          ? 'bg-slate-900 text-white border-slate-900'
          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
      )}
    >
      {children}
      {count != null ? (
        <span className={cn('text-[10px] font-mono px-1 rounded', active ? 'bg-white/20' : 'text-slate-400')}>
          {count}
        </span>
      ) : null}
    </button>
  );
}

function BulkBtn({ icon: Ic, label, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100',
        disabled && 'opacity-50 cursor-not-allowed hover:bg-transparent',
      )}
      title={disabled ? 'Coming soon' : undefined}
    >
      <Ic size={11} /> {label}
    </button>
  );
}

function Th({ children, align }) {
  return (
    <th
      className={cn(
        'px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500',
        align === 'right' && 'text-right',
      )}
    >
      {children}
    </th>
  );
}

function CellLink({ children, align, onClick }) {
  return (
    <td
      className={cn('px-3 py-3 align-middle cursor-pointer', align === 'right' && 'text-right')}
      onClick={onClick}
    >
      {children}
    </td>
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

function Row({ label, value, valueClass = '', muted }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className={muted ? 'text-slate-400 text-xs' : 'text-slate-600'}>{label}</span>
      <span
        className={cn('font-mono tabular-nums text-slate-900', muted && 'text-xs text-slate-500', valueClass)}
      >
        {value}
      </span>
    </div>
  );
}
