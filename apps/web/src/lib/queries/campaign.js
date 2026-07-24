import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const cKey = (workspaceId) => ['campaigns', workspaceId];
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

export function useCampaigns(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...cKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/campaigns${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCampaignSends(workspaceId, id) {
  return useInfiniteQuery({
    queryKey: [...cKey(workspaceId), 'sends', id],
    enabled: !!workspaceId && !!id,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/campaigns/${id}/sends${pageParam ? `?cursor=${pageParam}` : ''}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCreateCampaign(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/campaigns', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useUpdateCampaign(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/campaigns/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useDeleteCampaign(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/campaigns/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useSendCampaign(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/campaigns/${id}/send`, { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function flattenCampaigns(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

export function flattenSends(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

/** Visual tone for each campaign status. */
export const CAMPAIGN_STATUS_TONES = {
  draft: { tone: 'amber', label: 'Draft' },
  scheduled: { tone: 'blue', label: 'Scheduled' },
  sending: { tone: 'blue', label: 'Sending' },
  sent: { tone: 'green', label: 'Sent' },
  failed: { tone: 'red', label: 'Failed' },
  cancelled: { tone: 'slate', label: 'Cancelled' },
};
