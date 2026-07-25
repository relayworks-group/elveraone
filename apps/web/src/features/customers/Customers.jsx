import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { PageShell } from '@/components/ui/page-shell';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import {
  useCustomers,
  flattenCustomers,
  useCreateCustomer,
  useUpdateCustomer,
  useDeleteCustomer,
} from '@/lib/queries/customer';
import { CustomerEditorModal } from './CustomerEditorModal';
import { SendSmsModal } from './SendSmsModal';

const SEGMENT_CHIPS = [
  { id: 'all', label: 'All', filter: {} },
  { id: 'retail', label: 'Retail', filter: { segment: 'retail' } },
  { id: 'wholesale', label: 'Wholesale', filter: { segment: 'wholesale' } },
  { id: 'at-risk', label: 'At risk', filter: { status: 'at_risk' } },
  { id: 'new', label: 'New (30d)', filter: {} }, // client-side
  { id: 'vip', label: 'VIP', filter: { tag: 'VIP' } },
];

function daysSince(date) {
  if (!date) return Infinity;
  return Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
}

// Last-seen pill format matching the design: "today", "3 days ago",
// "2 mo ago", "1 yr ago", "—".
function lastSeenLabel(date) {
  if (!date) return 'Never';
  const d = daysSince(date);
  if (d === 0) return 'Today';
  if (d === 1) return '1 day ago';
  if (d < 30) return `${d} days ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${Math.floor(d / 365)} yr ago`;
}

// Tag colour map — matches the prototype's tag → tone heuristic.
function tagTone(tag) {
  if (tag === 'VIP') return 'amber';
  if (tag === 'Wholesale' || tag === 'Wholesale net-30') return 'blue';
  if (tag === 'New') return 'green';
  if (tag === 'High AOV') return 'purple';
  if (tag === 'Subscribed') return 'cyan';
  return 'slate';
}

export function Customers() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [search, setSearch] = useState('');
  const [chip, setChip] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTarget, setEditorTarget] = useState(null);
  const [smsOpen, setSmsOpen] = useState(false);

  // Server-side filter: chip's filter + free-text + tag dropdown. The
  // "new" chip is client-side (≥30d-young customers — derived from
  // created_at, can't be pushed down without a new query param).
  const apiFilters = useMemo(() => {
    const chipFilter = SEGMENT_CHIPS.find((s) => s.id === chip)?.filter || {};
    return {
      ...chipFilter,
      q: search.trim() || undefined,
      tag: tagFilter !== 'all' ? tagFilter : undefined,
      limit: 200,
    };
  }, [chip, search, tagFilter]);

  const customersQ = useCustomers(workspaceId, apiFilters);
  const raw = useMemo(() => flattenCustomers(customersQ), [customersQ]);
  const customers = useMemo(() => {
    if (chip === 'new') return raw.filter((c) => daysSince(c.created_at) < 30);
    return raw;
  }, [raw, chip]);

  const createMut = useCreateCustomer(workspaceId);
  const updateMut = useUpdateCustomer(workspaceId);
  const deleteMut = useDeleteCustomer(workspaceId);

  // Counts shown next to each chip — derived from the unfiltered
  // result so the badge values stay stable as the user chips around.
  // For chips that filter purely client-side (`new`) we count off the
  // raw result; the others derive from the same raw data but apply
  // their own predicate.
  const counts = useMemo(() => {
    return {
      all: raw.length,
      retail: raw.filter((c) => c.segment === 'retail').length,
      wholesale: raw.filter((c) => c.segment === 'wholesale').length,
      'at-risk': raw.filter((c) => c.status === 'at_risk').length,
      new: raw.filter((c) => daysSince(c.created_at) < 30).length,
      vip: raw.filter((c) => (c.tags || []).includes('VIP')).length,
    };
  }, [raw]);

  const allTags = useMemo(() => {
    const s = new Set();
    raw.forEach((c) => (c.tags || []).forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [raw]);

  const openCreate = () => {
    setEditorTarget(null);
    setEditorOpen(true);
  };
  const openEdit = (row) => {
    setEditorTarget(row);
    setEditorOpen(true);
  };
  const onSubmit = async (data) => {
    try {
      if (editorTarget) {
        await updateMut.mutateAsync({ id: editorTarget.id, ...data });
        toast.success('Customer updated');
      } else {
        await createMut.mutateAsync(data);
        toast.success('Customer added');
      }
      setEditorOpen(false);
    } catch (err) {
      toast.error(err?.message || 'Could not save customer');
    }
  };
  const onDelete = async (row) => {
    if (!window.confirm(`Delete ${row.name}? This won’t remove their orders.`)) return;
    try {
      await deleteMut.mutateAsync(row.id);
      toast.success(`${row.name} deleted`);
    } catch (err) {
      toast.error(err?.message || 'Could not delete');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setChip('all');
    setTagFilter('all');
  };

  return (
    <PageShell
      title="Customers"
      subtitle="Your customer book across retail, online and wholesale. Tag, segment and follow up."
      actions={
        <>
          <Button variant="outline">
            <I.upload size={14} /> Import
          </Button>
          <Button variant="outline">
            <I.download size={14} /> Export
          </Button>
          <Button variant="outline" onClick={() => setSmsOpen(true)}>
            <I.smartphone size={14} /> Send SMS
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <I.plus size={14} /> Add customer
          </Button>
        </>
      }
    >
      <CustomerStats customers={raw} />
      <div className="mt-3">
        <CustomerFilters
          search={search}
          setSearch={setSearch}
          chip={chip}
          setChip={setChip}
          tag={tagFilter}
          setTag={setTagFilter}
          allTags={allTags}
          counts={counts}
        />
      </div>

      <div className="mt-3">
        {customersQ.isLoading ? (
          <Card className="p-12 text-center text-slate-400 text-sm">Loading…</Card>
        ) : customers.length === 0 ? (
          <Card className="p-12">
            <div className="text-center">
              <I.users size={28} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No customers match these filters</p>
              <p className="text-xs text-slate-500 mt-1">
                Try clearing the search or selecting a different segment.
              </p>
              <Button variant="outline" onClick={clearFilters} className="mt-4">
                Clear filters
              </Button>
            </div>
          </Card>
        ) : (
          <CustomersTable
            rows={customers}
            onOpen={(c) => navigate(`/customers/${c.id}`)}
            onEdit={openEdit}
            onDelete={onDelete}
          />
        )}
      </div>

      <CustomerEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        customer={editorTarget}
        onSubmit={onSubmit}
        busy={createMut.isPending || updateMut.isPending}
      />

      <SendSmsModal open={smsOpen} onClose={() => setSmsOpen(false)} workspaceId={workspaceId} />
    </PageShell>
  );
}

function CustomerStats({ customers }) {
  const stats = useMemo(() => {
    const total = customers.length;
    const newThisMonth = customers.filter((c) => daysSince(c.created_at) < 30).length;
    const atRisk = customers.filter((c) => c.status === 'at_risk').length;
    const totalSpent = customers.reduce((s, c) => s + Number(c.total_spent || 0), 0);
    const avgLTV = total > 0 ? totalSpent / total : 0;
    return { total, newThisMonth, atRisk, totalSpent, avgLTV };
  }, [customers]);

  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
  };

  const cards = [
    {
      l: 'Total customers',
      v: stats.total.toLocaleString(),
      sub: `${stats.newThisMonth} new this month`,
      tone: 'slate',
      ic: I.users,
    },
    {
      l: 'Average LTV',
      v: fmt.money(stats.avgLTV),
      sub: 'across all segments',
      tone: 'green',
      ic: I.dollar,
    },
    {
      l: 'Lifetime revenue',
      v: fmt.money(stats.totalSpent),
      sub: 'across the book',
      tone: 'slate',
      ic: I.trend,
    },
    {
      l: 'At risk',
      v: stats.atRisk.toLocaleString(),
      sub: 'no recent activity',
      tone: 'amber',
      ic: I.alertTri,
    },
  ];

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

function CustomerFilters({ search, setSearch, chip, setChip, tag, setTag, allTags, counts }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or city…"
            className="pl-9 h-9"
          />
        </div>
        <NativeSelect value={tag} onChange={(e) => setTag(e.target.value)} className="w-44 [&_select]:h-9">
          <option value="all">All tags</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </NativeSelect>
        <Button variant="outline">
          <I.download size={13} /> Export
        </Button>
      </div>
      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
        {SEGMENT_CHIPS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setChip(s.id)}
            className={cn(
              'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
              chip === s.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
            )}
          >
            {s.label}
            <span
              className={cn(
                'text-[10px] font-mono px-1 rounded',
                chip === s.id ? 'bg-white/20' : 'text-slate-400',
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

function CustomersTable({ rows, onOpen, onEdit, onDelete }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <Th>Customer</Th>
              <Th>Tags</Th>
              <Th align="right">Orders</Th>
              <Th align="right">Total spent</Th>
              <Th>Last seen</Th>
              <Th>Location</Th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((c) => {
              const orders = Number(c.orders_count || 0);
              const spent = Number(c.total_spent || 0);
              const avg = orders > 0 ? spent / orders : 0;
              const d = c.last_order_at ? daysSince(c.last_order_at) : Infinity;
              const dotTone = d <= 7 ? 'bg-emerald-500' : d <= 30 ? 'bg-slate-400' : 'bg-amber-500';
              return (
                <tr
                  key={c.id}
                  onClick={() => onOpen(c)}
                  className="cursor-pointer hover:bg-slate-50/60 transition-colors"
                >
                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={c.name} size={36} />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-sm truncate">{c.name}</p>
                        <p className="text-xs text-slate-500 truncate">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="flex items-center gap-1 flex-wrap max-w-[200px]">
                      {(c.tags || []).slice(0, 2).map((t) => (
                        <Badge key={t} tone={tagTone(t)} size="xs">
                          {t}
                        </Badge>
                      ))}
                      {c.tags?.length > 2 ? (
                        <span className="text-[10px] font-mono text-slate-400">+{c.tags.length - 2}</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <p className="font-mono text-sm text-slate-700 tabular-nums">{orders}</p>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {fmt.money(spent)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">avg ${avg.toFixed(0)}</p>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <div className="flex items-center gap-1.5">
                      <span className={cn('w-1.5 h-1.5 rounded-full', dotTone)} />
                      <span className="text-xs text-slate-700">{lastSeenLabel(c.last_order_at)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <span className="text-xs text-slate-500">{c.city || '—'}</span>
                  </td>
                  <td className="px-3 py-3 align-middle" onClick={(e) => e.stopPropagation()}>
                    <RowActions onEdit={() => onEdit(c)} onDelete={() => onDelete(c)} />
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

function Th({ children, align = 'left' }) {
  return (
    <th
      className={cn(
        'px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500',
        align === 'right' ? 'text-right' : 'text-left',
      )}
    >
      {children}
    </th>
  );
}

function RowActions({ onEdit, onDelete }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        onClick={onEdit}
        title="Edit"
        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <I.edit size={13} />
      </button>
      <button
        onClick={onDelete}
        title="Delete"
        className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600"
      >
        <I.trash size={13} />
      </button>
    </div>
  );
}
