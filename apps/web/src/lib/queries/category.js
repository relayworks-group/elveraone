import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const cKey = (workspaceId) => ['categories', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

export function useCategories(workspaceId) {
  return useQuery({
    queryKey: cKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api('/categories', { headers: wsHeaders(workspaceId) });
      return res.data || [];
    },
  });
}

export function useCreateCategory(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ name }) =>
      api('/categories', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { name },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useUpdateCategory(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name, image_url }) =>
      api(`/categories/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: { name, ...(image_url !== undefined ? { image_url } : {}) },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: cKey(workspaceId) });
      // Product cards show category names — refresh them too once we surface
      // the relation in the product payload.
      qc.invalidateQueries({ queryKey: ['products', workspaceId] });
    },
  });
}

export function useDeleteCategory(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/categories/${id}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: cKey(workspaceId) });
      qc.invalidateQueries({ queryKey: ['products', workspaceId] });
    },
  });
}
