import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useCashFlow } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';
import { ReportSection, ReportContextBar, RangeDropdown, Kpi, rangeWindow } from './ReportShell';
import { useFavorites } from './useFavorites';
import { BarChart, Donut, chartPalette } from './Charts';

const REPORT_ID = 'cash-flow';

export function CashFlowPage() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { isFav, toggle } = useFavorites();

  const [range, setRange] = useState('this_quarter');
  const window = useMemo(() => rangeWindow(range), [range]);
  const filters = useMemo(() => ({ from: window.from, to: window.to }), [window]);
  const q = useCashFlow(workspaceId, filters);
  const d = q.data;

  const onExport = () => {
    if (!d) return;
    const csv = toCSV(d.categories, [
      { label: 'Category', key: 'label' },
      { label: 'Source type', key: 'source_type' },
      { label: 'Inflow', key: 'inflow' },
      { label: 'Outflow', key: 'outflow' },
      { label: 'Net', key: 'net' },
      { label: 'Entries', key: 'entry_count' },
    ]);
    downloadCSV(`cash-flow-${d.from || 'all'}_${d.to || 'all'}.csv`, csv);
  };

  // Compute a relative bar width for each row so the table reads
  // like a quick visual scan — matches the prototype's `BarRow`.
  const maxMag = useMemo(() => {
    if (!d) return 1;
    let m = 0;
    for (const c of d.categories) {
      m = Math.max(m, c.inflow, c.outflow);
    }
    return m || 1;
  }, [d]);

  return (
    <PageShell
      title="Cash Flow"
      subtitle="Money in and out of your cash accounts, categorised by source."
      actions={
        <>
          <RangeDropdown value={range} onChange={setRange} />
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

      {q.isLoading ? null : !d ? null : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            <Kpi label="Inflows" value={fmt.money(d.totals.inflows)} Icon={I.trend} tone="emerald" />
            <Kpi label="Outflows" value={fmt.money(d.totals.outflows)} Icon={I.trendDown} tone="rose" />
            <Kpi
              label="Net change in cash"
              value={fmt.money(d.totals.net)}
              Icon={I.banknote}
              tone={d.totals.net >= 0 ? 'sky' : 'amber'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3 mt-4">
            <ReportSection
              title="Cash in vs out"
              sub="Positive = inflow · negative = outflow"
              action={
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: chartPalette.emerald }} />
                    In
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ background: chartPalette.rose }} />
                    Out
                  </span>
                </div>
              }
            >
              {d.categories.length > 0 ? (
                // One signed bar per category — `net` is positive for
                // pure-inflow categories (sales, invoice payments) and
                // negative for pure-outflow (expenses, payroll). Each
                // bar carries its own colour based on direction so the
                // chart reads like a waterfall: green going up,
                // rose going down. The earlier two-series chart left
                // half of every category empty because no category is
                // ever simultaneously inflow + outflow.
                <BarChart
                  showLegend={false}
                  labels={d.categories.map((c) => c.label)}
                  series={[
                    {
                      name: 'Net',
                      data: d.categories.map((c) => ({
                        value: c.net,
                        itemStyle: {
                          color: c.net >= 0 ? chartPalette.emerald : chartPalette.rose,
                          borderRadius: c.net >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
                        },
                      })),
                      color: chartPalette.emerald,
                    },
                  ]}
                  height={280}
                />
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No cash movement in this period.
                </div>
              )}
            </ReportSection>
            <ReportSection title="Inflow share" sub="By category">
              {d.categories.filter((c) => c.inflow > 0).length > 0 ? (
                <Donut
                  height={260}
                  segments={d.categories
                    .filter((c) => c.inflow > 0)
                    .map((c, i) => ({
                      name: c.label,
                      value: c.inflow,
                      color: [
                        chartPalette.emerald,
                        chartPalette.sky,
                        chartPalette.purple,
                        chartPalette.amber,
                      ][i % 4],
                    }))}
                />
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs">No inflows.</div>
              )}
            </ReportSection>
          </div>

          <ReportSection
            title="Movement by category"
            sub={`${d.from || 'all-time'} → ${d.to || 'today'}`}
            className="mt-4"
          >
            {d.categories.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">No cash movement in this period.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] font-mono uppercase tracking-wider text-slate-400 border-b border-slate-200">
                    <Th>Category</Th>
                    <Th align="right">Inflow</Th>
                    <Th align="right">Outflow</Th>
                    <Th align="right">Net</Th>
                    <Th align="right" className="hidden sm:table-cell">
                      Entries
                    </Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {d.categories.map((c) => (
                    <tr key={c.source_type} className="hover:bg-slate-50/60 text-slate-700">
                      <td className="py-2.5 px-2">
                        <span className="font-medium text-slate-900">{c.label}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <BarCell
                          value={c.inflow}
                          max={maxMag}
                          color="bg-emerald-500"
                          tone="text-emerald-700"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <BarCell value={c.outflow} max={maxMag} color="bg-rose-500" tone="text-rose-700" />
                      </td>
                      <td
                        className={cn(
                          'py-2.5 px-2 text-right font-mono tabular-nums font-semibold',
                          c.net >= 0 ? 'text-slate-900' : 'text-rose-700',
                        )}
                      >
                        {fmt.moneyFull(c.net)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-xs text-slate-500 tabular-nums hidden sm:table-cell">
                        {c.entry_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50/60">
                  <tr>
                    <td className="py-3 px-2 font-bold text-slate-900 uppercase text-xs tracking-wider">
                      Net change
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {fmt.moneyFull(d.totals.inflows)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-rose-700">
                      {fmt.moneyFull(d.totals.outflows)}
                    </td>
                    <td
                      className={cn(
                        'py-3 px-2 text-right font-mono tabular-nums font-bold',
                        d.totals.net >= 0 ? 'text-slate-900' : 'text-rose-700',
                      )}
                    >
                      {fmt.moneyFull(d.totals.net)}
                    </td>
                    <td className="hidden sm:table-cell" />
                  </tr>
                </tfoot>
              </table>
            )}
          </ReportSection>
        </>
      )}
    </PageShell>
  );
}

function BarCell({ value, max, color, tone }) {
  if (value === 0) return <span className="font-mono tabular-nums text-slate-400">—</span>;
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden md:block">
        <div
          className={cn('h-full rounded-full', color)}
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
      <span className={cn('font-mono tabular-nums', tone)}>{fmt.moneyFull(value)}</span>
    </div>
  );
}

function Th({ children, align = 'left', className }) {
  return (
    <th className={cn('py-2 px-2 font-semibold', align === 'right' ? 'text-right' : 'text-left', className)}>
      {children}
    </th>
  );
}
