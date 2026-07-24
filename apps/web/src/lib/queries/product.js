import { useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const pKey = (workspaceId) => ['products', workspaceId];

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

/**
 * Cursor-paginated product list. Use TanStack's useInfiniteQuery so the page
 * can render a "Load more" or virtualised infinite scroll later — for now we
 * just flatten the first page.
 *
 * `filters` is the bag of supported ProductQuerySchema fields:
 *   { q, category_id, is_active, low_stock, min_price, max_price, limit }
 */
export function useProducts(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...pKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const qs = buildQueryString({ ...filters, cursor: pageParam });
      const res = await api(`/products${qs}`, { headers: wsHeaders(workspaceId) });
      return res;
    },
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCreateProduct(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/products', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pKey(workspaceId) }),
  });
}

export function useUpdateProduct(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/products/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pKey(workspaceId) }),
  });
}

export function useDeleteProduct(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/products/${id}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pKey(workspaceId) }),
  });
}

/** Flatten infiniteQuery pages → array of products. Returns [] until loaded. */
export function flattenProducts(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}
