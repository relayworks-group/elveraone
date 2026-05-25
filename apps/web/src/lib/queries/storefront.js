import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const settingsKey = (workspaceId) => ['storefront-settings', workspaceId];
const pagesKey = (workspaceId) => ['storefront-pages', workspaceId];

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

// ─── Settings ───
export function useStoreSettings(workspaceId) {
  return useQuery({
    queryKey: settingsKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: () => api('/storefront/settings', { headers: wsHeaders(workspaceId) }),
  });
}

export function useUpdateStoreSettings(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/storefront/settings', {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: settingsKey(workspaceId) }),
  });
}

// ─── Pages ───
export function useStorePages(workspaceId) {
  return useQuery({
    queryKey: pagesKey(workspaceId),
    enabled: !!workspaceId,
    queryFn: () => api('/storefront/pages', { headers: wsHeaders(workspaceId) }),
  });
}

export function useStorePage(workspaceId, id) {
  return useQuery({
    queryKey: [...pagesKey(workspaceId), id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/storefront/pages/${id}`, { headers: wsHeaders(workspaceId) }),
  });
}

export function useCreateStorePage(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/storefront/pages', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pagesKey(workspaceId) }),
  });
}

export function useUpdateStorePage(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/storefront/pages/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pagesKey(workspaceId) }),
  });
}

export function useDeleteStorePage(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/storefront/pages/${id}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: pagesKey(workspaceId) }),
  });
}

export function flattenPages(query) {
  return query.data?.data || [];
}
