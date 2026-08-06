import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });
const key = (workspaceId) => ['bank-accounts', workspaceId];

function buildQueryString(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

/**
 * A workspace has a handful of feeds, not pages of them, so this asks for the
 * lot rather than threading a cursor through the UI.
 */
export function useBankAccounts(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...key(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    queryFn: () =>
      api(`/bank-accounts${buildQueryString({ limit: 200, ...filters })}`, {
        headers: wsHeaders(workspaceId),
      }),
    select: (r) => r?.data || [],
  });
}

export function useBankAccount(workspaceId, id) {
  return useQuery({
    queryKey: [...key(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/bank-accounts/${id}`, { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data,
  });
}

// The banking overview embeds the feed list, so every write to a feed has to
// invalidate it too or the accounts tab and the sidebar badge drift apart.
function invalidateFeeds(qc, workspaceId) {
  qc.invalidateQueries({ queryKey: key(workspaceId) });
  qc.invalidateQueries({ queryKey: ['banking', workspaceId] });
}

export function useCreateBankAccount(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/bank-accounts', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => invalidateFeeds(qc, workspaceId),
  });
}

export function useUpdateBankAccount(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/bank-accounts/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => invalidateFeeds(qc, workspaceId),
  });
}

export function useDeleteBankAccount(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/bank-accounts/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => {
      invalidateFeeds(qc, workspaceId);
      // Deleting a feed purges its unreconciled lines.
      qc.invalidateQueries({ queryKey: ['imported-transactions', workspaceId] });
    },
  });
}
