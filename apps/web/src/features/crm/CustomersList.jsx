import { useState } from 'react';
import { cn } from '@/lib/cn';
import { useCustomers, flattenCustomers } from '@/lib/queries/customer';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

function money(v) {
  return `$${(Number(v) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function CustomersList({ workspaceId, onCreate, onOpen }) {
  const [search, setSearch] = useState('');
  const query = useCustomers(workspaceId, { q: search || undefined, limit: 50 });
  const customers = flattenCustomers(query);

  return (
    <div className="space-y-4">
      <Card className="p-3">
        <div className="relative">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, company or phone…"
            className="pl-9 h-9"
          />
        </div>
      </Card>

      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : query.isError ? (
        <Card className="p-8 text-center">
          <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load customers</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : customers.length === 0 ? (
        <Card className="p-12 text-center">
          <I.users size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            {search ? 'No customers match your search' : 'No customers yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {search ? 'Try a different search.' : 'Add your first customer to start building your CRM.'}
          </p>
          {!search && (
            <Button size="sm" variant="primary" onClick={onCreate}>
              <I.plus size={14} /> Add customer
            </Button>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Customer', 'Contact', 'Orders', 'Spent', 'Marketing'].map((h) => (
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
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => onOpen(c)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/60"
                  >
                    <td className="px-4 py-3 align-middle">
                      <div className="font-semibold text-slate-900">{c.name || '—'}</div>
                      {c.company && <div className="text-[11px] text-slate-500">{c.company}</div>}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="text-xs text-slate-700">{c.email || '—'}</div>
                      {c.phone && <div className="text-[11px] text-slate-500">{c.phone}</div>}
                    </td>
                    <td className="px-4 py-3 align-middle tabular-nums text-slate-700">
                      {c.orders_count || 0}
                    </td>
                    <td className="px-4 py-3 align-middle tabular-nums font-medium text-slate-900">
                      {money(c.total_spent)}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {c.unsubscribed_at ? (
                        <Badge tone="slate" size="sm">
                          Unsubscribed
                        </Badge>
                      ) : (
                        <Badge tone="green" size="sm">
                          <span className={cn('w-1.5 h-1.5 rounded-full bg-emerald-500')} /> Subscribed
                        </Badge>
                      )}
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
