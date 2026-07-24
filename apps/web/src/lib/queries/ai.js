import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

/**
 * Generate AI product descriptions in three tones (professional / casual /
 * enthusiastic) plus an SEO tagline. The server picks the LLM provider
 * (Anthropic or OpenAI) — the browser never calls an LLM directly.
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

/** Today's AI token spend / budget / remaining for the workspace. */
export function useAiUsage(workspaceId) {
  return useQuery({
    queryKey: ['ai-usage', workspaceId],
    enabled: !!workspaceId,
    queryFn: () => api('/ai/usage', { headers: wsHeaders(workspaceId) }),
  });
}

/**
 * Ask the assistant to change a storefront page. The server validates the
 * proposed action against the block schemas and returns the NEW block list;
 * the editor injects it into its working draft. `blocks` is the editor's
 * current working document (so the change builds on unsaved edits).
 */
export function useStorefrontEdit(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: ({ page_id, instruction, blocks }) =>
      api('/ai/storefront-edit', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { page_id, instruction, blocks },
      }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['ai-usage', workspaceId] }),
  });
}
