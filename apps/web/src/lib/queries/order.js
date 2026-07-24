import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const oKey = (workspaceId) => ['orders', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    s.set(k, String(v));
  }
  const out = s.toString();
  return out ? `?${out}` : '';
}

/**
 * Admin orders list. Filters:
 *   q       — match on contact_email or order id prefix
 *   status  — pending | paid | cancelled | refunded | failed
 *   channel — storefront | pos | wholesale
 *   cursor  — opaque cursor from a previous page
 */
export function useOrders(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...oKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    queryFn: () =>
      api(`/orders${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      }),
    select: (r) => ({ rows: r?.data || [], next_cursor: r?.next_cursor || null }),
    keepPreviousData: true,
  });
}

export function useOrder(workspaceId, id) {
  return useQuery({
    queryKey: [...oKey(workspaceId), id],
    enabled: !!workspaceId && !!id,
    queryFn: () =>
      api(`/orders/${id}`, {
        headers: wsHeaders(workspaceId),
      }),
    select: (r) => r?.data,
  });
}
