import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const sKey = (workspaceId) => ['customer-segments', workspaceId];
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

export function useSegments(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...sKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/customer-segments${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useSegmentPreview(workspaceId, id) {
  return useQuery({
    queryKey: [...sKey(workspaceId), 'preview', id],
    enabled: !!workspaceId && !!id,
    queryFn: () =>
      api(`/customer-segments/${id}/preview`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreateSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/customer-segments', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

export function useUpdateSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/customer-segments/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

export function useDeleteSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/customer-segments/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

export function flattenSegments(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

// ── Static-segment membership ──
export function useSegmentMembers(workspaceId, id) {
  return useQuery({
    queryKey: [...sKey(workspaceId), 'members', id],
    enabled: !!workspaceId && !!id,
    queryFn: () =>
      api(`/customer-segments/${id}/members`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useAddSegmentMembers(workspaceId, id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (customerIds) =>
      api(`/customer-segments/${id}/members`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { customer_ids: customerIds },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

export function useRemoveSegmentMembers(workspaceId, id) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (customerIds) =>
      api(`/customer-segments/${id}/members`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
        body: { customer_ids: customerIds },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}
