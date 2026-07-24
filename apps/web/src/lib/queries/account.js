import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const aKey = (workspaceId) => ['accounts', workspaceId];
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

/** Non-paginated list — the chart of accounts is small; fetch it in one page. */
export function useAccounts(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...aKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    queryFn: () =>
      api(`/accounts${buildQueryString({ limit: 500, ...filters })}`, {
        headers: wsHeaders(workspaceId),
      }).then((r) => r.data || []),
  });
}

export function useSeedDefaultAccounts(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api('/accounts/seed-defaults', { method: 'POST', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: aKey(workspaceId) }),
  });
}
