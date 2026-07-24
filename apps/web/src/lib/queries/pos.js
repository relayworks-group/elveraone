import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function buildQueryString(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

/** Cursor-paginated POS sales history for the Sales tab. */
export function usePosSales(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: ['pos-sales', workspaceId, filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/pos/sales${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

/**
 * Ring up a POS sale. A sale takes money, so the endpoint requires an
 * Idempotency-Key — we mint a fresh one per attempt (the caller reuses the
 * same key across retries by passing it in). Invalidates product + inventory
 * caches so the grid reflects the stock the sale just moved.
 */
export function useCreatePosSale(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ body, idempotencyKey }) =>
      api('/pos/sales', {
        method: 'POST',
        headers: { ...wsHeaders(workspaceId), 'Idempotency-Key': idempotencyKey },
        body,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', workspaceId] });
      qc.invalidateQueries({ queryKey: ['inventory', workspaceId] });
      qc.invalidateQueries({ queryKey: ['pos-sales', workspaceId] });
    },
  });
}
