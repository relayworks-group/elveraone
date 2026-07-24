import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const aKey = (workspaceId) => ['accounts', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

/**
 * Chart of accounts for the current workspace. The API lazy-seeds
 * the default chart on first call, so a brand-new workspace still
 * gets back the standard rows (1100 Cash, 4000 Sales, …).
 *
 * `type` is one of asset/liability/equity/income/expense (or omitted
 * for the full chart).
 */
export function useAccounts(workspaceId, { type } = {}) {
  return useQuery({
    queryKey: [...aKey(workspaceId), { type: type || null }],
    enabled: !!workspaceId,
    queryFn: () =>
      api(`/accounts${type ? `?type=${encodeURIComponent(type)}` : ''}`, {
        headers: wsHeaders(workspaceId),
      }),
    select: (r) => r?.data || [],
  });
}
