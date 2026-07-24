import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

// Resolve a system_key → Account row for the current workspace.
// The chart-seeder writes a stable system_key for every well-known
// account (cash_at_bank, sales_income, gst_collected, etc.) so trend
// charts can fetch a single account's ledger without hard-coding ids.
export function useSystemAccount(workspaceId, system_key) {
  return useQuery({
    queryKey: ['accounts', workspaceId, 'by-system-key', system_key],
    enabled: !!workspaceId && !!system_key,
    queryFn: async () => {
      const res = await api('/accounts?include_inactive=true', {
        headers: { 'X-Workspace-Id': workspaceId },
      });
      const list = res?.data || [];
      return list.find((a) => a.system_key === system_key) || null;
    },
  });
}
