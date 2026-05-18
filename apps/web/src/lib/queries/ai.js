import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

/**
 * Generate AI product descriptions in three tones (professional / casual /
 * enthusiastic). Server uses OpenAI under the hood — see the LLM integration.
 */
export function useGenerateProductCopy(workspaceId) {
  return useMutation({
    mutationFn: async ({ name, category, sku, current_description }) => {
      const res = await api('/ai/product-copy', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { name, category, sku, current_description },
      });
      return res?.data;
    },
  });
}
