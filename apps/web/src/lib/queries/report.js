import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

const rKey = (workspaceId, report, filters) => ['reports', workspaceId, report, filters];

export function useTrialBalance(workspaceId, filters) {
  return useQuery({
    queryKey: rKey(workspaceId, 'trial-balance', filters),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/reports/trial-balance${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || null;
    },
  });
}

export function useBalanceSheet(workspaceId, filters) {
  return useQuery({
    queryKey: rKey(workspaceId, 'balance-sheet', filters),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/reports/balance-sheet${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || null;
    },
  });
}

export function useProfitAndLoss(workspaceId, filters) {
  return useQuery({
    queryKey: rKey(workspaceId, 'profit-and-loss', filters),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/reports/profit-and-loss${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || null;
    },
  });
}

export function useCashFlow(workspaceId, filters) {
  return useQuery({
    queryKey: rKey(workspaceId, 'cash-flow', filters),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/reports/cash-flow${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || null;
    },
  });
}

// BAS returns 422 for non-GST-registered workspaces. We swallow that
// into a `_gated` flag so the page can render an inline notice
// instead of erroring out the whole query state.
export function useBas(workspaceId, filters) {
  return useQuery({
    queryKey: rKey(workspaceId, 'bas', filters),
    enabled: !!workspaceId,
    retry: false,
    queryFn: async () => {
      try {
        const res = await api(`/reports/bas${qs(filters)}`, {
          headers: wsHeaders(workspaceId),
        });
        return res?.data || null;
      } catch (err) {
        if (err?.status === 422) {
          return { _gated: true, message: err.message };
        }
        throw err;
      }
    },
  });
}

// Drilldown — entries for one account in a date window.
export function useAccountLedger(workspaceId, params, options = {}) {
  return useQuery({
    queryKey: rKey(workspaceId, 'account-ledger', params),
    enabled: !!workspaceId && !!params?.account_id && (options.enabled ?? true),
    queryFn: async () => {
      const res = await api(`/reports/account-ledger${qs(params)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || null;
    },
  });
}
