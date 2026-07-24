import { useState } from 'react';
import { useStaff, flattenStaff } from '@/lib/queries/payroll';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

const TYPE_LABELS = { full_time: 'Full time', part_time: 'Part time', casual: 'Casual' };

export function StaffList({ workspaceId, onCreate, onOpen }) {
  const [search, setSearch] = useState('');
  const query = useStaff(workspaceId, { q: search || undefined, limit: 50 });
  const staff = flattenStaff(query);

  return (
    <div className="space-y-4">
      <Card className="p-3">
        <div className="relative">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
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
          <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load staff</p>
          <p className="text-xs text-slate-500 mt-1">{query.error?.message || 'Try refreshing.'}</p>
        </Card>
      ) : staff.length === 0 ? (
        <Card className="p-12 text-center">
          <I.users size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            {search ? 'No staff match your search' : 'No staff members yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {search ? 'Try a different search.' : 'Add your first employee to start running payroll.'}
          </p>
          {!search && (
            <Button size="sm" variant="primary" onClick={onCreate}>
              <I.plus size={14} /> Add staff member
            </Button>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Name', 'Contact', 'Type', 'Pay basis', 'Status'].map((h) => (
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
                {staff.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onOpen(s)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/60"
                  >
                    <td className="px-4 py-3 align-middle">
                      <div className="font-semibold text-slate-900">
                        {s.first_name} {s.last_name}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="text-xs text-slate-700">{s.email || '—'}</div>
                      {s.phone && <div className="text-[11px] text-slate-500">{s.phone}</div>}
                    </td>
                    <td className="px-4 py-3 align-middle text-slate-700 text-xs">
                      {TYPE_LABELS[s.employment_type] || s.employment_type}
                    </td>
                    <td className="px-4 py-3 align-middle text-slate-700 text-xs capitalize">
                      {s.pay_basis}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {s.is_active ? (
                        <Badge tone="green" size="sm">
                          Active
                        </Badge>
                      ) : (
                        <Badge tone="slate" size="sm">
                          Inactive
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
