import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const eKey = (workspaceId) => ['expenses', workspaceId];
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

export function useExpenses(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...eKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/expenses${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useExpense(workspaceId, id) {
  return useQuery({
    queryKey: [...eKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/expenses/${id}`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreateExpense(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/expenses', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: eKey(workspaceId) }),
  });
}

export function useUpdateExpense(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/expenses/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: eKey(workspaceId) }),
  });
}

export function useDeleteExpense(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/expenses/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: eKey(workspaceId) }),
  });
}

export function flattenExpenses(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}
