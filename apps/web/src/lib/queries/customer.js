import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const cKey = (workspaceId) => ['customers', workspaceId];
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

export function useCustomers(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...cKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/customers${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCustomer(workspaceId, id) {
  return useQuery({
    queryKey: [...cKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/customers/${id}`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreateCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/customers', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useUpdateCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/customers/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useDeleteCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/customers/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function flattenCustomers(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}
