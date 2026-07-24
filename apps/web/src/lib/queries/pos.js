import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

/**
 * Ring up a POS sale. An Idempotency-Key is generated per attempt so a retried
 * submission never double-charges. Invalidates products (stock changed) plus
 * orders/invoices on success.
 */
export function useCreateSale(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idempotencyKey, ...body }) =>
      api('/pos/sales', {
        method: 'POST',
        headers: { ...wsHeaders(workspaceId), 'Idempotency-Key': idempotencyKey },
        body,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', workspaceId] });
      qc.invalidateQueries({ queryKey: ['orders', workspaceId] });
      qc.invalidateQueries({ queryKey: ['invoices', workspaceId] });
    },
  });
}
