import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * One-off SMS to a single recipient — a chosen customer and/or a manually
 * entered number. Distinct from campaign fan-out (see queries/campaign.js).
 * Invalidates the customers cache so a logged interaction shows up on the
 * customer's timeline immediately.
 */
export function useSendSms(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ customer_id, phone, body }) =>
      api('/sms/send', {
        method: 'POST',
        headers: { 'X-Workspace-Id': workspaceId },
        body: { customer_id: customer_id || undefined, phone: phone || undefined, body },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers', workspaceId] }),
  });
}
