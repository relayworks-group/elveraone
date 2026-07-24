import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useProfitAndLoss, useAccountLedger } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';
import { ReportSection, ReportContextBar, RangeDropdown, BasisToggle, Kpi, rangeWindow } from './ReportShell';
import { useFavorites } from './useFavorites';
import { AccountDrilldownModal } from './AccountDrilldownModal';
import { AreaChart, Donut, chartPalette } from './Charts';
import { useSystemAccount } from './useSystemAccount';
import { bucketize } from './trends';

const REPORT_ID = 'profit-and-loss';

// Compute the prior-period window — same length, shifted earlier.
// Used for the "vs prior period" delta on every KPI.
function priorWindow(window) {
  if (!window.from || !window.to) return { from: null, to: null };
  const f = new Date(window.from);
  const t = new Date(window.to);
  const len = Math.round((t - f) / 86_400_000) + 1;
  const priorTo = new Date(f.getTime() - 86_400_000);
  const priorFrom = new Date(priorTo.getTime() - (len - 1) * 86_400_000);
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: iso(priorFrom), to: iso(priorTo) };
}

function pct(curr, prior) {
  if (!prior) return null;
  return ((curr - prior) / Math.abs(prior)) * 100;
}

export function ProfitAndLossPage() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { isFav, toggle } = useFavorites();

  const [range, setRange] = useState('this_month');
  const [basis, setBasis] = useState('accrual');
  const [drilldown, setDrilldown] = useState(null);

  const window = useMemo(() => rangeWindow(range), [range]);
  const prior = useMemo(() => priorWindow(window), [window]);
  const filters = useMemo(() => ({ from: window.from, to: window.to, basis }), [window, basis]);
  const priorFilters = useMemo(() => ({ from: prior.from, to: prior.to, basis }), [prior, basis]);

  const q = useProfitAndLoss(workspaceId, filters);
  const qp = useProfitAndLoss(workspaceId, priorFilters);
  const d = q.data;
  const dp = qp.data;

  // ── Monthly revenue trend ──
  // Resolve sales_income → ledger entries → bucket per month so the
  // area chart shows the actual revenue trend for the active range.
  const salesAcc = useSystemAccount(workspaceId, 'sales_income');
  const ledger = useAccountLedger(
    workspaceId,
    { account_id: salesAcc.data?.id, from: window.from, to: window.to },
    { enabled: !!salesAcc.data?.id },
  );
  const trend = useMemo(() => {
    if (!ledger.data) return [];
    return bucketize(
      ledger.data.entries,
      (e) => Number(e.credit || 0) - Number(e.debit || 0),
      (e) => e.date,
      { from: window.from, to: window.to },
    );
  }, [ledger.data, window]);

  const onExport = () => {
    if (!d) return;
    const rows = [
      ...d.revenue.map((a) => ({ section: 'Revenue', ...a })),
      ...d.cogs.map((a) => ({ section: 'Cost of Sales', ...a })),
      ...d.operating_expenses.map((a) => ({
        section: 'Operating Expenses',
        ...a,
      })),
    ];
    const csv = toCSV(rows, [
      { label: 'Section', key: 'section' },
      { label: 'Code', key: 'code' },
      { label: 'Name', key: 'name' },
      { label: 'Balance', key: 'balance' },
    ]);
    downloadCSV(`profit-and-loss-${d.from || 'all'}_${d.to || 'all'}.csv`, csv);
  };

  return (
    <PageShell
      title="Profit & Loss"
      subtitle="Revenue less cost of sales less operating expenses."
      actions={
        <>
          <RangeDropdown value={range} onChange={setRange} />
          <BasisToggle value={basis} onChange={setBasis} />
          <Button variant="outline" onClick={onExport} disabled={!d}>
            <I.download size={14} /> Export
          </Button>
        </>
      }
    >
      <ReportContextBar
        onBack={() => navigate('/reports')}
        range={range}
        rangeNote="vs prior period"
        favorited={isFav(REPORT_ID)}
        onToggleFave={() => toggle(REPORT_ID)}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <Kpi
          label="Revenue"
          value={d ? fmt.money(d.totals.revenue) : '—'}
          delta={d && dp ? pct(d.totals.revenue, dp.totals.revenue) : null}
          Icon={I.trend}
          tone="emerald"
        />
        <Kpi
          label="Gross profit"
          value={d ? fmt.money(d.gross_profit) : '—'}
          delta={d && dp ? pct(d.gross_profit, dp.gross_profit) : null}
          Icon={I.trend}
          tone="sky"
        />
        <Kpi
          label="Net profit"
          value={d ? fmt.money(d.net_profit) : '—'}
          delta={d && dp ? pct(d.net_profit, dp.net_profit) : null}
          Icon={I.wallet}
          tone={d && d.net_profit < 0 ? 'rose' : 'purple'}
        />
        <Kpi
          label="Net margin"
          value={d && d.totals.revenue > 0 ? `${Math.round((d.net_profit / d.totals.revenue) * 100)}%` : '—'}
          Icon={I.pie}
          tone="amber"
        />
      </div>

      {d ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3 mt-4">
          <ReportSection title="Revenue trend" sub={`${d.from || 'all-time'} → ${d.to || 'today'}`}>
            {trend.length > 0 ? (
              <AreaChart series={trend} color={chartPalette.emerald} height={240} />
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">
                {ledger.isLoading ? 'Loading trend…' : 'No revenue in this period.'}
              </div>
            )}
          </ReportSection>
          <ReportSection title="Composition" sub="Where the money goes">
            <Donut
              height={240}
              segments={[
                {
                  name: 'Revenue',
                  value: d.totals.revenue,
                  color: chartPalette.emerald,
                },
                { name: 'Cost of sales', value: d.totals.cogs, color: chartPalette.amber },
                {
                  name: 'Operating expenses',
                  value: d.totals.operating_expenses,
                  color: chartPalette.rose,
                },
              ]}
            />
          </ReportSection>
        </div>
      ) : null}

      <ReportSection
        title="Profit & loss statement"
        sub={
          d
            ? `${d.from || 'all-time'} → ${d.to || 'today'}${dp ? ' · compared to prior period' : ''}`
            : 'Loading'
        }
        className="mt-4"
      >
        {q.isLoading ? (
          <div className="py-12 text-center text-slate-400 text-sm">Loading…</div>
        ) : !d ? null : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] font-mono uppercase tracking-wider text-slate-400 border-b border-slate-200">
                  <Th>Account</Th>
                  <Th align="right">This period</Th>
                  <Th align="right" className="hidden sm:table-cell">
                    Prior
                  </Th>
                  <Th align="right" className="hidden md:table-cell">
                    Change
                  </Th>
                </tr>
              </thead>
              <tbody>
                <SectionRows
                  label="Revenue"
                  accounts={d.revenue}
                  priorAccounts={dp?.revenue || []}
                  onDrilldown={setDrilldown}
                />
                <SubTotal name="Total revenue" amount={d.totals.revenue} prior={dp?.totals?.revenue} />
                <SectionRows
                  label="Cost of sales"
                  accounts={d.cogs}
                  priorAccounts={dp?.cogs || []}
                  onDrilldown={setDrilldown}
                />
                <SubTotal name="Gross profit" amount={d.gross_profit} prior={dp?.gross_profit} emphasize />
                <SectionRows
                  label="Operating expenses"
                  accounts={d.operating_expenses}
                  priorAccounts={dp?.operating_expenses || []}
                  onDrilldown={setDrilldown}
                />
                <SubTotal
                  name="Total operating expenses"
                  amount={d.totals.operating_expenses}
                  prior={dp?.totals?.operating_expenses}
                />
              </tbody>
              <tfoot>
                <tr
                  className={cn(
                    'text-sm font-bold border-t-2',
                    d.net_profit >= 0
                      ? 'text-emerald-700 border-emerald-200 bg-emerald-50/60'
                      : 'text-rose-700 border-rose-200 bg-rose-50/60',
                  )}
                >
                  <td className="py-3 px-2 uppercase text-xs tracking-wider">Net profit</td>
                  <td className="py-3 px-2 text-right tabular-nums font-mono">
                    {fmt.moneyFull(d.net_profit)}
                  </td>
                  <td className="py-3 px-2 text-right text-slate-500 tabular-nums hidden sm:table-cell">
                    {dp ? fmt.moneyFull(dp.net_profit) : '—'}
                  </td>
                  <td className="py-3 px-2 text-right tabular-nums hidden md:table-cell">
                    <DeltaCell curr={d.net_profit} prior={dp?.net_profit} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ReportSection>

      <AccountDrilldownModal
        open={!!drilldown}
        onClose={() => setDrilldown(null)}
        workspaceId={workspaceId}
        account_id={drilldown?.id}
        account_code={drilldown?.code}
        from={window.from}
        to={window.to}
      />
    </PageShell>
  );
}

function SectionRows({ label, accounts, priorAccounts, onDrilldown }) {
  const priorByCode = Object.fromEntries((priorAccounts || []).map((a) => [a.code, a.balance]));
  return (
    <>
      <tr>
        <td
          colSpan={4}
          className="pt-4 pb-1 px-2 text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold"
        >
          {label}
        </td>
      </tr>
      {accounts.length === 0 ? (
        <tr>
          <td colSpan={4} className="px-2 py-2 text-xs italic text-slate-400">
            Nothing posted in this period.
          </td>
        </tr>
      ) : (
        accounts.map((a) => {
          const prior = priorByCode[a.code] ?? 0;
          return (
            <tr
              key={a.account_id}
              onClick={() => onDrilldown?.({ id: a.account_id, code: a.code })}
              className="cursor-pointer hover:bg-slate-50/60 text-slate-700"
            >
              <td className="py-2 px-2 pl-6">
                {a.name}
                <span className="text-[10px] font-mono text-slate-300 ml-2">{a.code}</span>
              </td>
              <td className="py-2 px-2 text-right tabular-nums font-mono text-slate-900">
                {fmt.moneyFull(a.balance)}
              </td>
              <td className="py-2 px-2 text-right tabular-nums text-slate-400 hidden sm:table-cell">
                {fmt.moneyFull(prior)}
              </td>
              <td className="py-2 px-2 text-right tabular-nums hidden md:table-cell">
                <DeltaCell curr={a.balance} prior={prior} />
              </td>
            </tr>
          );
        })
      )}
    </>
  );
}

function SubTotal({ name, amount, prior, emphasize }) {
  return (
    <tr
      className={cn(
        'text-sm font-semibold text-slate-900 border-t border-slate-200',
        emphasize ? 'bg-slate-100' : 'bg-slate-50/60',
      )}
    >
      <td className="py-2 px-2">{name}</td>
      <td className="py-2 px-2 text-right tabular-nums font-mono">{fmt.moneyFull(amount)}</td>
      <td className="py-2 px-2 text-right tabular-nums text-slate-400 hidden sm:table-cell">
        {prior != null ? fmt.moneyFull(prior) : '—'}
      </td>
      <td className="py-2 px-2 text-right tabular-nums hidden md:table-cell">
        <DeltaCell curr={amount} prior={prior} />
      </td>
    </tr>
  );
}

function DeltaCell({ curr, prior }) {
  if (prior == null || prior === 0) return <span className="text-slate-300">—</span>;
  const delta = ((curr - prior) / Math.abs(prior)) * 100;
  return (
    <span className={cn('font-medium', delta >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
      {delta >= 0 ? '+' : ''}
      {delta.toFixed(0)}%
    </span>
  );
}

function Th({ children, align = 'left', className }) {
  return (
    <th className={cn('py-2 px-2 font-semibold', align === 'right' ? 'text-right' : 'text-left', className)}>
      {children}
    </th>
  );
}
