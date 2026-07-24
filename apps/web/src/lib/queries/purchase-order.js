import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });
const key = (workspaceId) => ['purchase-orders', workspaceId];

function buildQueryString(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function usePurchaseOrders(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...key(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/purchase-orders${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function usePurchaseOrder(workspaceId, id) {
  return useQuery({
    queryKey: [...key(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/purchase-orders/${id}`, { headers: wsHeaders(workspaceId) }),
  });
}

export function useCreatePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/purchase-orders', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useUpdatePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/purchase-orders/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useDeletePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/purchase-orders/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

// Receiving moves stock + posts the inventory journal — invalidate products
// and inventory too so those views reflect the received quantities.
export function useReceivePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      api(`/purchase-orders/${id}/receive`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: body || {},
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key(workspaceId) });
      qc.invalidateQueries({ queryKey: ['products', workspaceId] });
      qc.invalidateQueries({ queryKey: ['inventory', workspaceId] });
    },
  });
}
