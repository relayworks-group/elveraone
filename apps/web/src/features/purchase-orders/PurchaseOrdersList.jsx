import { useState } from 'react';
import { fmt } from '@/lib/fmt';
import { usePurchaseOrders, flattenPurchaseOrders } from '@/lib/queries/purchase-order';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';
import { PO_STATUS } from './status';

export function PurchaseOrdersList({ workspaceId, onCreate, onOpen }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const query = usePurchaseOrders(workspaceId, {
    q: search || undefined,
    status: status || undefined,
    limit: 50,
  });
  const orders = flattenPurchaseOrders(query);

  return (
    <div className="space-y-4">
      <Card className="p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by vendor or PO number…"
            className="pl-9 h-9"
          />
        </div>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
          <option value="">All statuses</option>
          {Object.entries(PO_STATUS).map(([value, s]) => (
            <option key={value} value={value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
      </Card>

      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : query.isError ? (
        <Card className="p-8 text-center">
          <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load purchase orders</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : orders.length === 0 ? (
        <Card className="p-12 text-center">
          <I.truck size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No purchase orders yet</p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Create a purchase order to restock from a vendor.
          </p>
          <Button size="sm" variant="primary" onClick={onCreate}>
            <I.plus size={14} /> New purchase order
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['PO #', 'Vendor', 'Status', 'Total'].map((h) => (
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
                {orders.map((po) => {
                  const s = PO_STATUS[po.status] || PO_STATUS.draft;
                  return (
                    <tr
                      key={po.id}
                      onClick={() => onOpen(po)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/60"
                    >
                      <td className="px-4 py-3 align-middle font-medium text-slate-900">{po.po_number}</td>
                      <td className="px-4 py-3 align-middle text-slate-700">{po.vendor_name}</td>
                      <td className="px-4 py-3 align-middle">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${s.className}`}
                        >
                          {s.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-middle tabular-nums font-medium text-slate-900">
                        {fmt.moneyFull(Number(po.total))}
                      </td>
                    </tr>
                  );
                })}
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
