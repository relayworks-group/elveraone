import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });
const key = (workspaceId) => ['imported-transactions', workspaceId];

function buildQueryString(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export function useImportedTransactions(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...key(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/imported-transactions${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function flattenImportedTransactions(query) {
  return (query.data?.pages || []).flatMap((p) => p?.data || []);
}

// Ignoring posts no journal, so the ledger and the invoice/expense lists are
// untouched — but the unmatched count (and therefore the sidebar badge) moves.
function invalidateFeed(qc, workspaceId) {
  qc.invalidateQueries({ queryKey: key(workspaceId) });
  qc.invalidateQueries({ queryKey: ['banking', workspaceId] });
}

export function useIgnoreTransaction(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/imported-transactions/${id}/ignore`, { method: 'PATCH', headers: wsHeaders(workspaceId) }),
    onSuccess: () => invalidateFeed(qc, workspaceId),
  });
}

export function useUnignoreTransaction(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/imported-transactions/${id}/unignore`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => invalidateFeed(qc, workspaceId),
  });
}

/**
 * One request for a whole selection. Rows that have moved on (already matched
 * or already ignored) are skipped server-side rather than failing the batch,
 * which matters because the list may have changed since it was rendered.
 */
export function useBulkIgnoreTransactions(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids) =>
      api('/imported-transactions/bulk-ignore', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { imported_transaction_ids: ids },
      }),
    onSuccess: () => invalidateFeed(qc, workspaceId),
  });
}
