import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const dKey = (workspaceId) => ['discount-codes', workspaceId];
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

export function useDiscountCodes(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...dKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const qs = buildQueryString({ ...filters, cursor: pageParam });
      const res = await api(`/discount-codes${qs}`, { headers: wsHeaders(workspaceId) });
      return res;
    },
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCreateDiscountCode(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/discount-codes', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: dKey(workspaceId) }),
  });
}

export function useUpdateDiscountCode(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/discount-codes/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: dKey(workspaceId) }),
  });
}

export function useDeleteDiscountCode(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/discount-codes/${id}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: dKey(workspaceId) }),
  });
}

export function flattenDiscountCodes(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

/**
 * Map persisted fields to the design's status concept:
 *   - !is_active → 'draft'
 *   - expiry_date < today → 'expired'
 *   - start_date > today → 'scheduled'
 *   - else → 'active'
 *
 * Dates are stored as DATEONLY ('YYYY-MM-DD' strings); compare against
 * today's local date for stable behaviour in the user's timezone.
 */
export function statusOf(discount, now = new Date()) {
  if (!discount?.is_active) return 'draft';
  const today = now.toISOString().slice(0, 10);
  if (discount.expiry_date && discount.expiry_date < today) return 'expired';
  if (discount.start_date && discount.start_date > today) return 'scheduled';
  return 'active';
}
