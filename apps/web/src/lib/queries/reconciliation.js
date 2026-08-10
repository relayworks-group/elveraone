import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });
const rulesKey = (workspaceId) => ['reconciliation-rules', workspaceId];

/**
 * A match posts to the general ledger, and may settle an invoice or re-point an
 * expense. That is the widest blast radius of any mutation in the app, so it is
 * centralised here rather than repeated per hook.
 *
 * Invoices and expenses are invalidated unconditionally rather than by
 * reference_type: `apply rules` reconciles many transactions of mixed types in
 * one call, and a stale invoice list is a real bug while an extra refetch is
 * free at this scale.
 */
function invalidateAfterMatch(qc, workspaceId) {
  for (const root of [
    'imported-transactions', // the row leaves (or rejoins) the feed
    'banking', // unmatched_count → sidebar badge
    'bank-accounts', // balances
    'accounts', // chart-of-accounts balances
    'reports', // trial balance, P&L, balance sheet, cash flow, BAS
    'invoices', // status / paid_amount
    'expenses', // funding account may have been re-pointed
  ]) {
    qc.invalidateQueries({ queryKey: [root, workspaceId] });
  }
}

export function useMatchTransaction(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/reconciliation/match', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => invalidateAfterMatch(qc, workspaceId),
  });
}

export function useUnmatchTransaction(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (importedTransactionId) =>
      api('/reconciliation/unmatch', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { imported_transaction_id: importedTransactionId },
      }),
    onSuccess: () => invalidateAfterMatch(qc, workspaceId),
  });
}

// ─── Rules ───

export function useReconciliationRules(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...rulesKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    queryFn: () => api('/reconciliation-rules', { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data || [],
  });
}

export function useCreateReconciliationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/reconciliation-rules', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rulesKey(workspaceId) }),
  });
}

export function useUpdateReconciliationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/reconciliation-rules/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rulesKey(workspaceId) }),
  });
}

export function useDeleteReconciliationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/reconciliation-rules/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rulesKey(workspaceId) }),
  });
}

/**
 * Back-apply every active rule to the existing feed. An auto-apply rule posts
 * journals, so this carries the same blast radius as a manual match.
 */
export function useApplyReconciliationRules(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api('/reconciliation-rules/apply', { method: 'POST', headers: wsHeaders(workspaceId), body: {} }),
    onSuccess: () => invalidateAfterMatch(qc, workspaceId),
  });
}
