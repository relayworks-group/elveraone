import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useInvoices, flattenInvoices } from '@/lib/queries/invoice';
import { INVOICE_STATUS, STATUS_FILTER_ORDER } from './constants';
import { balanceFor, daysOverdue, formatShortDate } from './helpers';

// ── List page ───────────────────────────────────────────────────

export function Invoices() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  // Pull a generous page from the server; client-side filter handles
  // status/search since invoice volumes per workspace stay small (~100s,
  // not 10,000s) and the UI's status chips don't round-trip on every click.
  const query = useInvoices(workspaceId, { limit: 200 });
  const all = flattenInvoices(query);

  const counts = useMemo(() => {
    const c = { all: all.length };
    for (const s of ['draft', 'sent', 'partial', 'overdue', 'paid']) {
      c[s] = all.filter((i) => i.status === s).length;
    }
    return c;
  }, [all]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((inv) => {
      if (q && !`${inv.invoice_number} ${inv.customer_name}`.toLowerCase().includes(q)) {
        return false;
      }
      if (status !== 'all' && inv.status !== status) return false;
      return true;
    });
  }, [all, search, status]);

  return (
    <PageShell
      title="Invoices"
      subtitle="Accounts receivable across wholesale and B2B. Raise, send and reconcile — wired to your ledger."
      actions={
        <>
          <Button size="md" variant="outline">
            <I.download size={14} /> Export
          </Button>
          <Button size="md" variant="primary" onClick={() => navigate('/invoices/new')}>
            <I.plus size={14} /> New invoice
          </Button>
        </>
      }
    >
      <InvoiceStats invoices={all} />
      <InvoiceFilters
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        counts={counts}
      />
      {query.isLoading ? (
        <Card className="p-12 text-center text-sm text-slate-400">Loading invoices…</Card>
      ) : query.isError ? (
        <Card className="p-12 text-center text-sm text-rose-600">
          Couldn&rsquo;t load invoices — {String(query.error?.message || query.error)}
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <I.file size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">No invoices match these filters</p>
          {search || status !== 'all' ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
            >
              Clear filters
            </Button>
          ) : (
            <Button variant="primary" size="sm" className="mt-3" onClick={() => navigate('/invoices/new')}>
              <I.plus size={12} /> Create your first invoice
            </Button>
          )}
        </Card>
      ) : (
        <InvoicesTable rows={filtered} />
      )}
    </PageShell>
  );
}

// ── Stats cards ─────────────────────────────────────────────────

function InvoiceStats({ invoices }) {
  const outstanding = invoices
    .filter((i) => !['paid', 'draft', 'void'].includes(i.status))
    .reduce((s, i) => s + balanceFor(i), 0);
  const overdue = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + balanceFor(i), 0);
  const draft = invoices.filter((i) => i.status === 'draft').length;
  const paid30 = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + Number(i.total || 0), 0);

  const cards = [
    { l: 'Outstanding', v: fmt.money(outstanding), sub: 'awaiting payment', tone: 'slate', ic: I.file },
    { l: 'Overdue', v: fmt.money(overdue), sub: 'past due date', tone: 'red', ic: I.alertTri },
    { l: 'Paid', v: fmt.money(paid30), sub: 'received', tone: 'green', ic: I.checkCircle },
    { l: 'Drafts', v: String(draft), sub: 'not yet sent', tone: 'slate', ic: I.edit },
  ];
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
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
          <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">
            {c.v}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5">{c.sub}</p>
        </Card>
      ))}
    </div>
  );
}

// ── Filters strip ───────────────────────────────────────────────

function InvoiceFilters({ search, setSearch, status, setStatus, counts }) {
  const statuses = [
    { id: 'all', l: 'All' },
    { id: 'draft', l: 'Draft' },
    { id: 'sent', l: 'Sent' },
    { id: 'partial', l: 'Part-paid' },
    { id: 'overdue', l: 'Overdue' },
    { id: 'paid', l: 'Paid' },
  ];
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice # or customer…"
            className="pl-9 h-9"
          />
        </div>
        <Button variant="outline" size="md">
          <I.download size={13} /> Export
        </Button>
      </div>
      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
        {STATUS_FILTER_ORDER.map((sid) => {
          const s = statuses.find((x) => x.id === sid);
          if (!s) return null;
          const active = status === sid;
          return (
            <button
              key={sid}
              type="button"
              onClick={() => setStatus(sid)}
              className={cn(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              {s.l}
              {counts[sid] != null ? (
                <span
                  className={cn(
                    'text-[10px] font-mono px-1 rounded',
                    active ? 'bg-white/20' : 'text-slate-400',
                  )}
                >
                  {counts[sid]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// ── Table ───────────────────────────────────────────────────────

function InvoicesTable({ rows }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              <Th>Invoice</Th>
              <Th>Customer</Th>
              <Th>Issued</Th>
              <Th>Due</Th>
              <Th align="right">Amount</Th>
              <Th align="right">Balance</Th>
              <Th>Status</Th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((inv) => {
              const st = INVOICE_STATUS[inv.status] || INVOICE_STATUS.draft;
              const od = daysOverdue(inv);
              const balance = balanceFor(inv);
              return (
                <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3 align-middle">
                    <Link
                      to={`/invoices/${inv.id}`}
                      className="font-mono text-sm font-semibold text-slate-900 hover:text-slate-700"
                    >
                      {inv.invoice_number}
                    </Link>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <Link to={`/invoices/${inv.id}`} className="flex items-center gap-2.5 min-w-0 group">
                      <Avatar name={inv.customer_name} size={28} />
                      <p className="text-sm font-medium text-slate-900 truncate max-w-[180px] group-hover:text-slate-700">
                        {inv.customer_name}
                      </p>
                    </Link>
                  </td>
                  <td className="px-3 py-3 align-middle text-xs text-slate-600">
                    {formatShortDate(inv.issue_date)}
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <p className="text-xs text-slate-600">{formatShortDate(inv.due_date)}</p>
                    {od > 0 ? <p className="text-[10px] font-mono text-rose-600">{od}d overdue</p> : null}
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {fmt.moneyFull(inv.total)}
                    </span>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <span
                      className={cn(
                        'font-mono text-sm tabular-nums',
                        balance > 0 ? 'text-slate-900' : 'text-slate-400',
                      )}
                    >
                      {fmt.moneyFull(balance)}
                    </span>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <Badge tone={st.tone} size="sm">
                      <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} /> {st.label}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 align-middle text-right">
                    <Link
                      to={`/invoices/${inv.id}`}
                      className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 inline-flex items-center justify-center"
                    >
                      <I.chevRight size={14} />
                    </Link>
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
        align === 'right' && 'text-right',
      )}
    >
      {children}
    </th>
  );
}
