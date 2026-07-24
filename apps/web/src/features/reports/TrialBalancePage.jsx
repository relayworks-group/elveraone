import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useTrialBalance } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';
import { ReportSection, ReportContextBar, RangeDropdown, BasisToggle, Kpi, rangeWindow } from './ReportShell';
import { useFavorites } from './useFavorites';
import { AccountDrilldownModal } from './AccountDrilldownModal';
import { BarChart, chartPalette } from './Charts';

const REPORT_ID = 'trial-balance';

export function TrialBalancePage() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { isFav, toggle } = useFavorites();

  const [range, setRange] = useState('this_quarter');
  const [basis, setBasis] = useState('accrual');
  const [drilldown, setDrilldown] = useState(null);

  const window = useMemo(() => rangeWindow(range), [range]);
  const filters = useMemo(() => ({ from: window.from, to: window.to, basis }), [window, basis]);
  const q = useTrialBalance(workspaceId, filters);
  const d = q.data;

  const onExport = () => {
    if (!d) return;
    const csv = toCSV(d.accounts, [
      { label: 'Code', key: 'code' },
      { label: 'Name', key: 'name' },
      { label: 'Type', key: 'type' },
      { label: 'Debit', key: 'balance_debit' },
      { label: 'Credit', key: 'balance_credit' },
      { label: 'Activity (DR)', key: 'total_debit' },
      { label: 'Activity (CR)', key: 'total_credit' },
    ]);
    downloadCSV(`trial-balance-${d.from || 'all'}_${d.to || 'all'}.csv`, csv);
  };

  return (
    <PageShell
      title="Trial Balance"
      subtitle="Every account with its debits, credits and balance for the period."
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
        favorited={isFav(REPORT_ID)}
        onToggleFave={() => toggle(REPORT_ID)}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <Kpi label="Total debits" value={d ? fmt.money(d.total_debit) : '—'} Icon={I.trend} tone="sky" />
        <Kpi
          label="Total credits"
          value={d ? fmt.money(d.total_credit) : '—'}
          Icon={I.trendDown}
          tone="amber"
        />
        <Kpi label="Accounts" value={d ? d.accounts.length : '—'} Icon={I.layers} tone="slate" />
        <Kpi
          label="Status"
          value={d ? (d.balanced ? 'Balanced' : 'Out of balance') : '—'}
          Icon={d?.balanced === false ? I.alertTri : I.check}
          tone={d?.balanced === false ? 'rose' : 'emerald'}
        />
      </div>

      {d && d.accounts.length > 0 ? (
        <ReportSection
          title="Top accounts by activity"
          sub="Largest period balances on either side"
          className="mt-4"
          action={
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: chartPalette.blue }} />
                Debit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: chartPalette.slate }} />
                Credit
              </span>
            </div>
          }
        >
          {(() => {
            // Every account naturally carries its balance on ONE side
            // (assets/expenses → DR; liabilities/equity/income → CR).
            // A two-series chart leaves the opposing column empty for
            // every row, which is why we saw "missing" bars.
            //
            // Use a SINGLE series and colour each bar by its side:
            // blue for DR-balance accounts, slate for CR. Display
            // value is the natural-side balance (the other is 0).
            const top = [...d.accounts]
              .sort(
                (a, b) =>
                  Math.max(b.balance_debit, b.balance_credit) - Math.max(a.balance_debit, a.balance_credit),
              )
              .slice(0, 10);
            return (
              <BarChart
                showLegend={false}
                labels={top.map((a) => a.name)}
                series={[
                  {
                    name: 'Balance',
                    data: top.map((a) => ({
                      value: Math.max(a.balance_debit, a.balance_credit),
                      itemStyle: {
                        color: a.balance_debit >= a.balance_credit ? chartPalette.blue : chartPalette.slate,
                        borderRadius: [3, 3, 0, 0],
                      },
                    })),
                    color: chartPalette.blue,
                  },
                ]}
                height={280}
              />
            );
          })()}
        </ReportSection>
      ) : null}

      <ReportSection
        title="Trial balance"
        sub={d ? `${d.accounts.length} accounts · ${d.from || 'all-time'} → ${d.to || 'today'}` : 'Loading'}
        className="mt-4"
      >
        {q.isLoading ? (
          <div className="py-12 text-center text-slate-400 text-sm">Loading…</div>
        ) : !d || d.accounts.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">No postings in this period.</div>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] font-mono uppercase tracking-wider text-slate-400 border-b border-slate-200">
                  <Th>Account</Th>
                  <Th align="right">Debit</Th>
                  <Th align="right">Credit</Th>
                  <Th align="right">Entries</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.accounts.map((a) => (
                  <tr
                    key={a.account_id}
                    onClick={() => setDrilldown({ id: a.account_id, code: a.code })}
                    className="cursor-pointer hover:bg-slate-50/60 transition-colors text-slate-700"
                  >
                    <td className="py-2.5 px-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-slate-400 w-12">{a.code}</span>
                        <span className="font-medium text-slate-900">{a.name}</span>
                        <span className="text-[10px] font-mono uppercase text-slate-400">{a.type}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900">
                      {a.balance_debit > 0 ? fmt.moneyFull(a.balance_debit) : ''}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900">
                      {a.balance_credit > 0 ? fmt.moneyFull(a.balance_credit) : ''}
                    </td>
                    <td className="py-2.5 px-2 text-right text-xs text-slate-500 tabular-nums">
                      {a.entry_count}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50/60">
                <tr>
                  <td className="px-2 py-3 text-[11px] font-mono uppercase tracking-wider text-slate-700">
                    Totals
                  </td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                    {fmt.moneyFull(d.total_debit)}
                  </td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums font-bold text-slate-900">
                    {fmt.moneyFull(d.total_credit)}
                  </td>
                  <td className="px-2 py-3 text-right">
                    {d.balanced ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-emerald-600">
                        <I.check size={11} /> Balanced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase text-rose-600">
                        <I.alertTri size={11} /> Off
                      </span>
                    )}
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

function Th({ children, align = 'left' }) {
  return (
    <th className={cn('py-2 px-2 font-semibold', align === 'right' ? 'text-right' : 'text-left')}>
      {children}
    </th>
  );
}
