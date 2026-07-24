import { useState } from 'react';
import { fmt } from '@/lib/fmt';
import { useExpenses, flattenExpenses } from '@/lib/queries/expense';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

export function ExpensesList({ workspaceId, onCreate, onEdit, onDelete }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const query = useExpenses(workspaceId, {
    q: search || undefined,
    status: status || undefined,
    limit: 50,
  });
  const expenses = flattenExpenses(query);

  return (
    <div className="space-y-4">
      <Card className="p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by vendor, description or reference…"
            className="pl-9 h-9"
          />
        </div>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
          <option value="">All statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </NativeSelect>
      </Card>

      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : query.isError ? (
        <Card className="p-8 text-center">
          <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load expenses</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : expenses.length === 0 ? (
        <Card className="p-12 text-center">
          <I.receipt size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No expenses yet</p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Record your first expense to start tracking spend and GST.
          </p>
          <Button size="sm" variant="primary" onClick={onCreate}>
            <I.plus size={14} /> Record expense
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Date', 'Vendor', 'GST', 'Total', 'Status', ''].map((h) => (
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
                {expenses.map((e) => (
                  <tr key={e.id} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-4 py-3 align-middle whitespace-nowrap text-slate-700">
                      {e.expense_date}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="font-semibold text-slate-900">{e.vendor_name || '—'}</div>
                      {e.description && <div className="text-[11px] text-slate-500">{e.description}</div>}
                    </td>
                    <td className="px-4 py-3 align-middle tabular-nums text-slate-700">
                      {fmt.moneyFull(Number(e.gst_amount))}
                    </td>
                    <td className="px-4 py-3 align-middle tabular-nums font-medium text-slate-900">
                      {fmt.moneyFull(Number(e.total))}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <Badge tone={e.status === 'paid' ? 'green' : 'slate'} size="sm">
                        {e.status === 'paid' ? 'Paid' : 'Unpaid'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => onEdit(e)}>
                        <I.edit size={13} /> Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => onDelete(e)}>
                        <I.trash size={13} className="text-red-500" />
                      </Button>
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
