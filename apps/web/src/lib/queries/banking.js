import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });
const key = (workspaceId) => ['banking', workspaceId];
const overviewKey = (workspaceId) => [...key(workspaceId), 'overview'];

/**
 * GET /v1/banking — connections, feeds and the unmatched count in one payload.
 *
 * useUnmatchedCount and usePlaidEnabled deliberately share this exact query key
 * and differ only in `select`. TanStack applies `select` per observer, so the
 * always-mounted sidebar badge and the banking page share ONE network request
 * rather than polling the endpoint twice.
 */
export function useBankingOverview(workspaceId) {
  return useQuery({
    queryKey: overviewKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: () => api('/banking', { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data,
  });
}

/** Drives the sidebar badge. Polled, because the sync worker changes it. */
export function useUnmatchedCount(workspaceId) {
  return useQuery({
    queryKey: overviewKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: () => api('/banking', { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data?.unmatched_count ?? 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function usePlaidEnabled(workspaceId) {
  return useQuery({
    queryKey: overviewKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: () => api('/banking', { headers: wsHeaders(workspaceId) }),
    select: (r) => !!r?.data?.plaid_enabled,
  });
}

export function useBankConnections(workspaceId) {
  return useQuery({
    queryKey: [...key(workspaceId), 'connections'],
    enabled: !!workspaceId,
    queryFn: () => api('/banking/connections', { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data || [],
  });
}

// A connect or a sync changes feeds and (once the worker runs) the feed itself.
function invalidateBanking(qc, workspaceId) {
  qc.invalidateQueries({ queryKey: key(workspaceId) });
  qc.invalidateQueries({ queryKey: ['bank-accounts', workspaceId] });
  qc.invalidateQueries({ queryKey: ['imported-transactions', workspaceId] });
}

// ─── Basiq ───

export function useBasiqConnectInit(workspaceId) {
  return useMutation({
    mutationFn: (body = {}) =>
      api('/banking/basiq/connect-init', { method: 'POST', headers: wsHeaders(workspaceId), body }),
  });
}

export function useBasiqConnectFinalise(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body = {}) =>
      api('/banking/basiq/connect-finalise', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: () => invalidateBanking(qc, workspaceId),
  });
}

// ─── Plaid (only reachable when the server reports plaid_enabled) ───

export function usePlaidConnectInit(workspaceId) {
  return useMutation({
    mutationFn: (body = {}) =>
      api('/banking/plaid/connect-init', { method: 'POST', headers: wsHeaders(workspaceId), body }),
  });
}

export function usePlaidConnectFinalise(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/banking/plaid/connect-finalise', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: () => invalidateBanking(qc, workspaceId),
  });
}

// ─── Sync + disconnect ───

/**
 * Returns 202 — the sync runs on the worker. The invalidation below therefore
 * refreshes the *request* state, not the results; the feed arrives on the next
 * poll or refetch.
 */
export function useSyncBankFeeds(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body = {}) =>
      api('/banking/sync', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => invalidateBanking(qc, workspaceId),
  });
}

export function useDisconnectBankConnection(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/banking/connections/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => invalidateBanking(qc, workspaceId),
  });
}
