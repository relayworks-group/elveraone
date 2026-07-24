import { useMemo, useState } from 'react';
import { PageShell } from '@/components/ui/page-shell';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { useAccounts } from '@/lib/queries/account';

// Chart of accounts — visual language pulled from new_design/coa/page.jsx:
// stat strip with coloured-icon-box StatCards, filter card with
// search + Export + Trial balance buttons, status pills with count
// chips, grouped-tbody table where each type has a header row showing
// the type label, accounting class + normal-balance meta, and a
// section total.
//
// Backend caveat: we don't compute account balances yet. Balance and
// Tax code columns render "—" with a small footnote so the layout
// matches the design without inventing numbers.

const moneyAud = (n) =>
  new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(Number(n) || 0);

const ACCOUNT_TYPES = [
  { id: 'asset', label: 'Assets', tone: 'blue', cls: 'Balance sheet', normal: 'debit' },
  { id: 'liability', label: 'Liabilities', tone: 'amber', cls: 'Balance sheet', normal: 'credit' },
  { id: 'equity', label: 'Equity', tone: 'purple', cls: 'Balance sheet', normal: 'credit' },
  { id: 'income', label: 'Income', tone: 'green', cls: 'P&L', normal: 'credit' },
  { id: 'expense', label: 'Expenses', tone: 'rose', cls: 'P&L', normal: 'debit' },
];

const TONE_TEXT = {
  blue: 'text-blue-700 bg-blue-50',
  amber: 'text-amber-700 bg-amber-50',
  purple: 'text-purple-700 bg-purple-50',
  green: 'text-emerald-700 bg-emerald-50',
  rose: 'text-rose-700 bg-rose-50',
};

export function Accounts() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [q, setQ] = useState('');
  const [type, setType] = useState('all');

  const query = useAccounts(workspaceId);
  const rows = useMemo(() => query.data || [], [query.data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((a) => {
      if (type !== 'all' && a.type !== type) return false;
      if (needle && !`${a.code} ${a.name}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [rows, q, type]);

  const counts = useMemo(() => {
    const c = { all: rows.length };
    for (const a of rows) c[a.type] = (c[a.type] || 0) + 1;
    return c;
  }, [rows]);

  // Stat-strip aggregates — we have count-by-type but no balances.
  const byType = useMemo(() => {
    const out = {};
    for (const t of ACCOUNT_TYPES) out[t.id] = [];
    for (const a of rows) {
      if (!out[a.type]) out[a.type] = [];
      out[a.type].push(a);
    }
    return out;
  }, [rows]);

  return (
    <PageShell
      title="Chart of accounts"
      subtitle="The ledger accounts your bookkeeping posts to. Default chart auto-seeded; customisation lands in a later release."
      actions={
        <>
          <Button size="md" variant="outline" disabled>
            <I.sheet size={14} /> Trial balance
          </Button>
          <Button size="md" variant="primary" disabled>
            <I.plus size={14} /> New account
          </Button>
        </>
      }
    >
      {/* ── Stat strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total assets"
          value={byType.asset.length}
          sub={byType.asset.length === 1 ? 'account' : 'accounts'}
          tone="blue"
          icon={I.wallet}
        />
        <StatCard
          label="Total liabilities"
          value={byType.liability.length}
          sub={byType.liability.length === 1 ? 'account' : 'accounts'}
          tone="amber"
          icon={I.card}
        />
        <StatCard
          label="Income / Expense"
          value={byType.income.length + byType.expense.length}
          sub={`${byType.income.length} income · ${byType.expense.length} expense`}
          tone="green"
          icon={I.trend}
        />
        <StatCard
          label="All accounts"
          value={rows.length}
          sub={`${ACCOUNT_TYPES.length} classes`}
          tone="slate"
          icon={I.layers}
        />
      </div>

      {/* ── Filter card ── */}
      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by code or account name…"
              className="pl-9 h-9"
            />
          </div>
          <Button variant="outline" size="md" disabled>
            <I.download size={13} /> Export
          </Button>
          <Button variant="outline" size="md" disabled>
            <I.sheet size={13} /> Trial balance
          </Button>
        </div>
        <div className="flex items-center gap-1.5 mt-3 flex-wrap">
          <PillBtn active={type === 'all'} count={counts.all} onClick={() => setType('all')}>
            All
          </PillBtn>
          {ACCOUNT_TYPES.map((t) => (
            <PillBtn key={t.id} active={type === t.id} count={counts[t.id]} onClick={() => setType(t.id)}>
              {t.label}
            </PillBtn>
          ))}
        </div>
      </Card>

      {/* ── Grouped table ── */}
      {query.isLoading ? (
        <Card className="p-10 text-center text-sm text-slate-400">Loading…</Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-400">
          {q || type !== 'all'
            ? 'No accounts match the filters.'
            : 'No accounts yet. The default chart will appear after your first journal posts.'}
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  <Th className="w-28">Code</Th>
                  <Th>Account</Th>
                  <Th>Tax code</Th>
                  <Th align="right">Balance</Th>
                  <th className="w-10 px-3 py-2.5" />
                </tr>
              </thead>
              {ACCOUNT_TYPES.map((t) => {
                const list = filtered.filter((a) => a.type === t.id);
                if (list.length === 0) return null;
                return (
                  <tbody key={t.id} className="divide-y divide-slate-100">
                    <tr className="bg-slate-50/40">
                      <td colSpan={5} className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded',
                              TONE_TEXT[t.tone] || TONE_TEXT.blue,
                            )}
                          >
                            {t.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {t.cls} · normal {t.normal}
                          </span>
                          <span className="flex-1" />
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {moneyAud(list.reduce((s, a) => s + Number(a.balance || 0), 0))}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {list.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 cursor-pointer">
                        <Td>
                          <span className="font-mono text-xs text-slate-500">{a.code}</span>
                        </Td>
                        <Td>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900">{a.name}</span>
                            {a.system_key ? (
                              <span title="System account — auto-posted to by the platform">
                                <I.lock size={10} className="text-slate-300" />
                              </span>
                            ) : null}
                            {a.system_key ? (
                              <span className="text-[10px] font-mono text-slate-400">{a.system_key}</span>
                            ) : null}
                          </div>
                          {a.description ? (
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">{a.description}</p>
                          ) : null}
                        </Td>
                        <Td>
                          <span className="text-xs text-slate-400">—</span>
                        </Td>
                        <Td align="right">
                          <span
                            className={cn(
                              'font-mono text-sm tabular-nums',
                              Number(a.balance) ? 'text-slate-900' : 'text-slate-400',
                            )}
                          >
                            {moneyAud(a.balance)}
                          </span>
                        </Td>
                        <Td>
                          <button
                            type="button"
                            className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center"
                          >
                            <I.moreV size={14} />
                          </button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        </Card>
      )}

      <p className="text-[11px] text-slate-400 leading-relaxed">
        Accounts with a <I.lock size={9} className="inline align-baseline" /> icon are auto-posted to by the
        platform (sales, GST collected, COGS, etc.). Balances are the all-time net from posted journals, shown
        on each account&rsquo;s natural side. The Tax code column is a placeholder — it ships in a future
        ticket.
      </p>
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

function Th({ children, align, className = '' }) {
  return (
    <th
      className={cn(
        'px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500',
        align === 'right' && 'text-right',
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({ children, align }) {
  return <td className={cn('px-4 py-2.5 align-middle', align === 'right' && 'text-right')}>{children}</td>;
}
