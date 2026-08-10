import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') s.set(k, v);
  }
  const str = s.toString();
  return str ? `?${str}` : '';
}

const key = (workspaceId) => ['campaigns', workspaceId];

// A dispatch is handed to a background worker, so the status and delivery
// counts keep changing after /send returns. Poll while anything is still in
// flight and stop as soon as every campaign reaches a terminal state.
const POLL_MS = 3000;

export function useCampaigns(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...key(workspaceId), filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/campaigns${qs({ ...filters, limit: 200, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
    refetchInterval: (query) => {
      const rows = (query.state.data?.pages || []).flatMap((p) => p?.data || []);
      return rows.some((c) => c.status === 'sending') ? POLL_MS : false;
    },
  });
}

export function useCreateCampaign(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/campaigns', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useUpdateCampaign(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/campaigns/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useDeleteCampaign(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/campaigns/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => c.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useSendCampaign(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/campaigns/${id}/send`, { method: 'POST', headers: wsHeaders(workspaceId), body: {} }),
    onSuccess: () => c.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}
