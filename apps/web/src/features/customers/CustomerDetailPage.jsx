import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import {
  useCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
  useInteractions,
  flattenInteractions,
  useLogInteraction,
  useCustomerOrders,
} from '@/lib/queries/customer';
import { CustomerEditorModal } from './CustomerEditorModal';
import { SendSmsModal } from './SendSmsModal';

// Order status → tone for the status badges (matches the prototype's
// 4-state heuristic — paid/fulfilled/pending/refunded).
const ORDER_STATUS = {
  paid: ['Paid', 'green'],
  fulfilled: ['Fulfilled', 'blue'],
  pending: ['Pending', 'amber'],
  refunded: ['Refunded', 'slate'],
  completed: ['Completed', 'green'],
  partially_refunded: ['Partial refund', 'amber'],
  void: ['Void', 'slate'],
  draft: ['Draft', 'slate'],
};

function tagTone(tag) {
  if (tag === 'VIP') return 'amber';
  if (tag === 'Wholesale' || tag === 'Wholesale net-30') return 'blue';
  if (tag === 'New') return 'green';
  if (tag === 'High AOV') return 'purple';
  if (tag === 'Subscribed') return 'cyan';
  return 'slate';
}

function daysSince(date) {
  if (!date) return Infinity;
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
}

function lastSeenLabel(date) {
  if (!date) return 'never';
  const d = daysSince(date);
  if (d === 0) return 'today';
  if (d === 1) return '1 day ago';
  if (d < 30) return `${d} days ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${Math.floor(d / 365)} yr ago`;
}

function fmtMonthYear(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
}
function fmtDayMonth(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
}
function fmtDayMonthYear(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const customerQ = useCustomer(workspaceId, id);
  const interactionsQ = useInteractions(workspaceId, id);
  const allInteractions = useMemo(() => flattenInteractions(interactionsQ), [interactionsQ]);
  const c = customerQ.data;
  const ordersQ = useCustomerOrders(workspaceId, c?.email);
  const orders = ordersQ.data || [];

  const updateMut = useUpdateCustomer(workspaceId);
  const deleteMut = useDeleteCustomer(workspaceId);

  const [tab, setTab] = useState('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [logType, setLogType] = useState('note');
  const [newTag, setNewTag] = useState('');
  const [tagOpen, setTagOpen] = useState(false);

  const saveTags = async (tags) => {
    try {
      await updateMut.mutateAsync({ id: c.id, tags });
    } catch (err) {
      toast.error(err?.message || 'Could not update tags');
    }
  };
  const addTag = async () => {
    const t = newTag.trim();
    if (!t) return;
    const current = Array.isArray(c.tags) ? c.tags : [];
    if (current.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setNewTag('');
      return;
    }
    setNewTag('');
    setTagOpen(false);
    await saveTags([...current, t]);
  };
  const removeTag = (t) => saveTags((c.tags || []).filter((x) => x !== t));

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  if (!c) {
    return (
      <div className="px-5 pb-12">
        <Card className="p-12 text-center text-slate-400 text-sm mt-5">
          {customerQ.isLoading ? 'Loading customer…' : 'Customer not found.'}
        </Card>
      </div>
    );
  }

  const notes = allInteractions.filter((i) => i.type === 'note');
  const comms = allInteractions.filter((i) => i.type !== 'note');

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'orders', label: `Orders (${c.orders_count || orders.length})` },
    { id: 'notes', label: `Notes (${notes.length})` },
    { id: 'communication', label: 'Communication' },
  ];

  const openLog = (type) => {
    setLogType(type);
    setLogOpen(true);
  };

  const onSaveEdit = async (data) => {
    try {
      await updateMut.mutateAsync({ id: c.id, ...data });
      toast.success('Customer updated');
      setEditorOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Could not save');
    }
  };

  const onDelete = async () => {
    if (!window.confirm(`Delete ${c.name}? This won’t remove their orders.`)) return;
    try {
      await deleteMut.mutateAsync(c.id);
      toast.success(`${c.name} deleted`);
      navigate('/customers');
    } catch (err) {
      toast.error(err?.message || 'Could not delete');
    }
  };

  return (
    <div className="px-5 pb-12">
      {/* Sticky header — back button + breadcrumb + name + action buttons + tabs */}
      <div className="sticky top-0 z-30 -mx-5 px-5 bg-slate-100/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/customers')}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
          >
            <I.arrowLeft size={15} />
          </button>
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={c.name} size={36} />
            <div className="min-w-0">
              <nav className="flex items-center gap-1.5 text-xs text-slate-500">
                <button onClick={() => navigate('/customers')} className="hover:text-slate-900">
                  Customers
                </button>
                <I.chevRight size={11} className="text-slate-300" />
                <span className="text-slate-900 font-medium truncate">{c.name}</span>
              </nav>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5 leading-tight truncate">
                {c.name}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <Button variant="outline" onClick={() => openLog('email')}>
              <I.mail size={13} /> Email
            </Button>
            <Button variant="outline" onClick={() => setSmsOpen(true)}>
              <I.smartphone size={13} /> SMS
            </Button>
            <Button variant="outline" onClick={() => openLog('call')}>
              <I.phone size={13} /> Call
            </Button>
            <Button variant="outline" onClick={() => setEditorOpen(true)}>
              <I.edit size={13} /> Edit
            </Button>
          </div>
        </div>
        {/* Tabs sit inside the same sticky shell so they stay pinned. */}
        <div className="flex items-center gap-0 border-t border-slate-200/70 -mx-px overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap',
                tab === t.id
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 mt-5">
        <div className="space-y-4 min-w-0">
          {tab === 'overview' && (
            <>
              <CustomerKpis customer={c} orders={orders} />
              <RecentOrders
                orders={orders.slice(0, 4)}
                total={orders.length}
                onSeeAll={() => setTab('orders')}
              />
              <NotesPreview
                notes={notes.slice(0, 2)}
                workspaceId={workspaceId}
                customerId={c.id}
                onSeeAll={() => setTab('notes')}
              />
            </>
          )}
          {tab === 'orders' && <OrdersTable orders={orders} loading={ordersQ.isLoading} />}
          {tab === 'notes' && <NotesTab notes={notes} workspaceId={workspaceId} customerId={c.id} />}
          {tab === 'communication' && <CommunicationLog items={comms} onLog={openLog} />}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <Card className="p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Contact</p>
            <div className="space-y-2">
              <ContactRow icon={I.mail} value={c.email} />
              {c.phone ? <ContactRow icon={I.phone} value={c.phone} /> : null}
              {c.city ? <ContactRow icon={I.building} value={c.city} /> : null}
              {c.company ? <ContactRow icon={I.user} value={c.company} /> : null}
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Tags</p>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(c.tags || []).map((t) => (
                <span key={t} className="inline-flex items-center gap-1">
                  <Badge tone={tagTone(t)} size="sm">
                    {t}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    disabled={updateMut.isPending}
                    className="text-slate-400 hover:text-rose-600 disabled:opacity-50"
                    aria-label={`Remove tag ${t}`}
                  >
                    <I.x size={11} />
                  </button>
                </span>
              ))}
              {tagOpen ? (
                <span className="inline-flex items-center gap-1">
                  <Input
                    autoFocus
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTag();
                      } else if (e.key === 'Escape') {
                        setTagOpen(false);
                        setNewTag('');
                      }
                    }}
                    onBlur={() => {
                      if (!newTag.trim()) setTagOpen(false);
                    }}
                    placeholder="Add a tag…"
                    className="h-6 w-28 text-xs px-2"
                    maxLength={48}
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    disabled={!newTag.trim() || updateMut.isPending}
                    className="text-[11px] font-medium text-slate-700 hover:text-slate-900 disabled:opacity-50"
                  >
                    Add
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setTagOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 px-2 py-0.5 rounded-md border border-dashed border-slate-300"
                >
                  <I.plus size={10} /> Add tag
                </button>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Status</p>
            <div className="flex items-center gap-2 mb-3">
              <StatusPill status={c.status} />
            </div>
            <p className="text-xs text-slate-500">Joined {fmtMonthYear(c.created_at)}.</p>
            <p className="text-xs text-slate-500 mt-1">Last order {lastSeenLabel(c.last_order_at)}.</p>
            {c.last_contact_date ? (
              <p className="text-xs text-slate-500 mt-1">
                Last contact {lastSeenLabel(c.last_contact_date)}.
              </p>
            ) : null}
          </Card>

          <Card className="p-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Actions</p>
            <button
              onClick={onDelete}
              className="w-full text-left text-xs text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-md flex items-center gap-2"
            >
              <I.trash size={13} /> Delete customer
            </button>
          </Card>
        </aside>
      </div>

      <CustomerEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        customer={c}
        onSubmit={onSaveEdit}
        busy={updateMut.isPending}
      />

      <LogInteractionModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        type={logType}
        customer={c}
        workspaceId={workspaceId}
      />

      <SendSmsModal open={smsOpen} onClose={() => setSmsOpen(false)} customer={c} workspaceId={workspaceId} />
    </div>
  );
}

function StatusPill({ status }) {
  if (status === 'active') {
    return (
      <Badge tone="green" size="md">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
      </Badge>
    );
  }
  if (status === 'at_risk') {
    return (
      <Badge tone="amber" size="md">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> At risk
      </Badge>
    );
  }
  return (
    <Badge tone="slate" size="md">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-500" /> Churned
    </Badge>
  );
}

function CustomerKpis({ customer, orders }) {
  const total = Number(customer.total_spent || 0);
  const count = Number(customer.orders_count || orders.length || 0);
  const avg = count > 0 ? total / count : 0;
  const lastTotal = orders[0]?.total ? Number(orders[0].total) : 0;
  return (
    <Card className="p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">Lifetime</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Total spent" value={fmt.money(total)} />
        <Kpi label="Orders" value={count.toString()} />
        <Kpi label="Avg order" value={fmt.money(avg)} />
        <Kpi label="Last order" value={lastTotal > 0 ? fmt.money(lastTotal) : '—'} />
      </div>
    </Card>
  );
}

function Kpi({ label, value }) {
  return (
    <div>
      <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-[22px] font-bold text-slate-900 mt-1 tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

function RecentOrders({ orders, total, onSeeAll }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Recent orders</p>
        {total > 4 ? (
          <button
            onClick={onSeeAll}
            className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
          >
            See all <I.chevRight size={11} />
          </button>
        ) : null}
      </div>
      {orders.length === 0 ? (
        <EmptyLine icon={I.cart} label="No orders for this customer yet." />
      ) : (
        <div className="space-y-1">
          {orders.map((o) => {
            const [label, tone] = ORDER_STATUS[o.status] || [o.status, 'slate'];
            return (
              <div
                key={o.id}
                className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0"
              >
                <span className="font-mono text-xs text-slate-500 w-24 truncate">
                  {o.order_number || o.id.slice(0, 10)}
                </span>
                <span className="text-xs text-slate-500 w-20">{fmtDayMonth(o.created_at)}</span>
                <span className="text-xs text-slate-700 flex-1">
                  {o.items?.length || o.item_count || 0}{' '}
                  {(o.items?.length || o.item_count) === 1 ? 'item' : 'items'}
                </span>
                <Badge tone={tone} size="xs">
                  {label}
                </Badge>
                <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                  {fmt.moneyFull(Number(o.total || 0))}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function OrdersTable({ orders, loading }) {
  if (loading) {
    return <Card className="p-8 text-center text-slate-400 text-sm">Loading orders…</Card>;
  }
  if (orders.length === 0) {
    return (
      <Card className="p-12">
        <div className="text-center">
          <I.cart size={28} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-700">No orders yet</p>
          <p className="text-xs text-slate-500 mt-1">Orders this customer places will appear here.</p>
        </div>
      </Card>
    );
  }
  return (
    <Card className="p-0 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-slate-50/60 border-b border-slate-200">
          <tr className="text-left">
            <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Order
            </th>
            <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Date
            </th>
            <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Items
            </th>
            <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Status
            </th>
            <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orders.map((o) => {
            const [label, tone] = ORDER_STATUS[o.status] || [o.status, 'slate'];
            return (
              <tr key={o.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <span className="font-mono text-xs text-slate-700">
                    {o.order_number || o.id.slice(0, 10)}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{fmtDayMonthYear(o.created_at)}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{o.items?.length || o.item_count || 0}</td>
                <td className="px-4 py-3">
                  <Badge tone={tone} size="sm">
                    {label}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                  {fmt.moneyFull(Number(o.total || 0))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function NotesPreview({ notes, workspaceId, customerId, onSeeAll }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Recent notes</p>
        {notes.length > 0 ? (
          <button
            onClick={onSeeAll}
            className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
          >
            See all <I.chevRight size={11} />
          </button>
        ) : null}
      </div>
      {notes.length === 0 ? (
        <NoteComposer workspaceId={workspaceId} customerId={customerId} compact />
      ) : (
        <NotesList notes={notes} compact />
      )}
    </Card>
  );
}

function NotesTab({ notes, workspaceId, customerId }) {
  return (
    <div className="space-y-3">
      <NoteComposer workspaceId={workspaceId} customerId={customerId} />
      {notes.length === 0 ? (
        <Card className="p-12">
          <div className="text-center">
            <I.note size={28} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No notes yet</p>
            <p className="text-xs text-slate-500 mt-1">Add a note above to remember what you discussed.</p>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <NotesList notes={notes} />
        </Card>
      )}
    </div>
  );
}

function NoteComposer({ workspaceId, customerId, compact }) {
  const [text, setText] = useState('');
  const mut = useLogInteraction(workspaceId, customerId);
  const save = async () => {
    const body = text.trim();
    if (!body) return;
    try {
      await mut.mutateAsync({ type: 'note', body });
      setText('');
      toast.success('Note saved');
    } catch (err) {
      toast.error(err?.message || 'Could not save note');
    }
  };
  return (
    <Card className="p-4">
      <Textarea
        rows={compact ? 2 : 3}
        placeholder="Add a note about this customer…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="border-0 focus:ring-0 resize-none p-0 text-sm"
      />
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 mt-2">
        <Button variant="primary" size="sm" onClick={save} disabled={!text.trim() || mut.isPending}>
          {mut.isPending ? (
            <>
              <I.loader size={12} className="animate-spin" /> Saving
            </>
          ) : (
            'Save note'
          )}
        </Button>
      </div>
    </Card>
  );
}

function NotesList({ notes }) {
  return (
    <div className="space-y-3">
      {notes.map((n) => (
        <div key={n.id} className="flex gap-3">
          <Avatar name={n.recorded_by_user_id || 'Team'} size={28} />
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <p className="text-sm font-semibold text-slate-900">Team</p>
              <p className="text-[11px] text-slate-400">{lastSeenLabel(n.occurred_at || n.created_at)}</p>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed mt-0.5 whitespace-pre-wrap">{n.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function CommunicationLog({ items, onLog }) {
  const iconMap = { email: I.mail, sms: I.phone, call: I.phone };
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Communication log</p>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => onLog('email')}>
            <I.mail size={11} /> Log email
          </Button>
          <Button variant="outline" size="sm" onClick={() => onLog('sms')}>
            <I.message size={11} /> Log SMS
          </Button>
          <Button variant="outline" size="sm" onClick={() => onLog('call')}>
            <I.phone size={11} /> Log call
          </Button>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyLine icon={I.mail} label="No emails, SMS or calls logged yet." />
      ) : (
        <div className="space-y-1">
          {items.map((it) => {
            const Ic = iconMap[it.type] || I.mail;
            return (
              <div
                key={it.id}
                className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0"
              >
                <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Ic size={13} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-700 truncate">
                    {it.subject || it.body || `${it.type.toUpperCase()} logged`}
                  </p>
                  {it.subject && it.body ? (
                    <p className="text-xs text-slate-500 truncate">{it.body}</p>
                  ) : null}
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {lastSeenLabel(it.occurred_at || it.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function EmptyLine({ icon: Ic, label }) {
  return (
    <div className="py-6 flex flex-col items-center gap-2 text-slate-400">
      <Ic size={20} />
      <p className="text-xs">{label}</p>
    </div>
  );
}

function ContactRow({ icon: Ic, value }) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      <Ic size={13} className="text-slate-400 shrink-0" />
      <span className="text-slate-700 truncate">{value}</span>
    </div>
  );
}

// ── Log email / sms / call modal ────────────────────────────────────
const INTERACTION_LABEL = { email: 'Email', sms: 'SMS', call: 'Call', note: 'Note' };
const INTERACTION_ICON = { email: I.mail, sms: I.message, call: I.phone, note: I.note };

function LogInteractionModal({ open, onClose, type, customer, workspaceId }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [direction, setDirection] = useState('outbound');
  const [occurredAt, setOccurredAt] = useState('');
  const mut = useLogInteraction(workspaceId, customer?.id);

  useEffect(() => {
    if (!open) return;
    setSubject('');
    setBody('');
    setDirection('outbound');
    setOccurredAt(new Date().toISOString().slice(0, 16));
  }, [open, type]);

  const submit = async () => {
    try {
      await mut.mutateAsync({
        type,
        direction: type === 'note' ? 'internal' : direction,
        subject: subject.trim() || undefined,
        body: body.trim() || undefined,
        occurred_at: occurredAt ? new Date(occurredAt).toISOString() : undefined,
      });
      toast.success(`${INTERACTION_LABEL[type]} logged`);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Could not save');
    }
  };

  const valid = type === 'note' ? body.trim().length > 0 : !!subject.trim() || !!body.trim();
  const Ic = INTERACTION_ICON[type] || I.mail;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={`Log ${INTERACTION_LABEL[type]?.toLowerCase()}`}
      description={
        type === 'note'
          ? 'Internal — only visible to your team.'
          : 'Captures one touchpoint with the customer in their timeline.'
      }
      icon={<Ic size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mut.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid || mut.isPending}>
            {mut.isPending ? (
              <>
                <I.loader size={13} className="animate-spin" /> Logging…
              </>
            ) : (
              <>
                <I.check size={13} /> Log {INTERACTION_LABEL[type]?.toLowerCase()}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {type !== 'note' && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1.5 block">Direction</Label>
                <NativeSelect value={direction} onChange={(e) => setDirection(e.target.value)}>
                  <option value="outbound">Sent to customer</option>
                  <option value="inbound">Received from customer</option>
                </NativeSelect>
              </div>
              <div>
                <Label className="mb-1.5 block">Occurred at</Label>
                <Input
                  type="datetime-local"
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label className="mb-1.5 block">
                Subject <span className="text-slate-400">(or body below)</span>
              </Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={type === 'email' ? 'Order shipped — tracking inside' : 'Quick check-in'}
              />
            </div>
          </>
        )}
        <div>
          <Label className="mb-1.5 block">
            {type === 'note' ? 'Note' : 'Body'}
            {type === 'note' ? <span className="text-rose-500 ml-1">*</span> : null}
          </Label>
          <Textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              type === 'call'
                ? 'Discussed wholesale terms; they’ll review next week.'
                : type === 'note'
                  ? 'Anything you want to remember.'
                  : ''
            }
          />
        </div>
      </div>
    </Modal>
  );
}
