import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const iKey = (workspaceId, customerId) => ['customer-interactions', workspaceId, customerId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

export function useInteractions(workspaceId, customerId) {
  return useInfiniteQuery({
    queryKey: [...iKey(workspaceId, customerId), 'list'],
    enabled: !!workspaceId && !!customerId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/customers/${customerId}/interactions${pageParam ? `?cursor=${pageParam}` : ''}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function useCreateInteraction(workspaceId, customerId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api(`/customers/${customerId}/interactions`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: iKey(workspaceId, customerId) }),
  });
}

export function flattenInteractions(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}
