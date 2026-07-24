import { usePayruns, flattenPayruns } from '@/lib/queries/payroll';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';

const STATUS_TONE = { draft: 'slate', processed: 'blue', paid: 'green' };

export function PayrunsList({ workspaceId, onCreate, onOpen }) {
  const query = usePayruns(workspaceId, { limit: 50 });
  const payruns = flattenPayruns(query);

  return (
    <div className="space-y-4">
      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : query.isError ? (
        <Card className="p-8 text-center">
          <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load pay runs</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : payruns.length === 0 ? (
        <Card className="p-12 text-center">
          <I.wallet size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No pay runs yet</p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Create a pay run to calculate wages, tax and super for your staff.
          </p>
          <Button size="sm" variant="primary" onClick={onCreate}>
            <I.plus size={14} /> New pay run
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Pay run', 'Period', 'Pay date', 'Gross', 'Tax', 'Super', 'Net', 'Status'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payruns.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => onOpen(p)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/60"
                  >
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.payrun_number}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.period_start} → {p.period_end}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.payment_date}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {fmt.moneyFull(Number(p.total_gross))}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {fmt.moneyFull(Number(p.total_tax))}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {fmt.moneyFull(Number(p.total_super))}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-medium text-slate-900">
                      {fmt.moneyFull(Number(p.total_net))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[p.status] || 'slate'} size="sm" className="capitalize">
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {query.hasNextPage && (
        <div className="flex justify-center pt-1">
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
    </div>
  );
}
