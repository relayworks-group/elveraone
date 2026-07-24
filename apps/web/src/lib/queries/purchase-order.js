import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const poKey = (workspaceId) => ['purchase-orders', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function buildQueryString(params) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    search.set(k, String(v));
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

export function usePurchaseOrders(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...poKey(workspaceId), 'list', filters],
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
    queryKey: [...poKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/purchase-orders/${id}`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreatePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/purchase-orders', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: poKey(workspaceId) }),
  });
}

export function useUpdatePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/purchase-orders/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: poKey(workspaceId) }),
  });
}

export function useReceivePurchaseOrder(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, lines }) =>
      api(`/purchase-orders/${id}/receive`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: lines ? { lines } : {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: poKey(workspaceId) }),
  });
}

export function flattenPurchaseOrders(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}
