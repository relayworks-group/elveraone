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
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({ queryKey: pagesKey(workspaceId) });
      // Saving the live page mirrors its blocks into the live VERSION row
      // server-side — a stale versions cache would revert the canvas when
      // the merchant switches versions and back.
      qc.invalidateQueries({ queryKey: ['storefront-page-versions', workspaceId, id] });
    },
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

// ── Plain (non-hook) helpers — for flows that touch MANY pages in one go,
// e.g. "Use theme" seeding a starter draft on every page. Callers
// invalidate the pages/versions caches themselves when done.
export function createStorePageApi(workspaceId, values) {
  return api('/storefront/pages', { method: 'POST', headers: wsHeaders(workspaceId), body: values });
}

export function createPageVersionApi(workspaceId, pageId, name, chrome) {
  return api(`/storefront/pages/${pageId}/versions`, {
    method: 'POST',
    headers: wsHeaders(workspaceId),
    body: { name, ...(chrome !== undefined ? { chrome } : {}) },
  });
}

export function updatePageVersionApi(workspaceId, pageId, versionId, blocks, chrome) {
  return api(`/storefront/pages/${pageId}/versions/${versionId}`, {
    method: 'PATCH',
    headers: wsHeaders(workspaceId),
    body: { ...(blocks !== undefined ? { blocks } : {}), ...(chrome !== undefined ? { chrome } : {}) },
  });
}

// ─── Page versions ───
const versionsKey = (workspaceId, pageId) => ['storefront-page-versions', workspaceId, pageId];

export function usePageVersions(workspaceId, pageId) {
  return useQuery({
    queryKey: versionsKey(workspaceId, pageId),
    enabled: !!workspaceId && !!pageId,
    queryFn: () => api(`/storefront/pages/${pageId}/versions`, { headers: wsHeaders(workspaceId) }),
    select: (r) => r?.data || [],
  });
}

export function useCreatePageVersion(workspaceId, pageId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api(`/storefront/pages/${pageId}/versions`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: versionsKey(workspaceId, pageId) }),
  });
}

export function useUpdatePageVersion(workspaceId, pageId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/storefront/pages/${pageId}/versions/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: versionsKey(workspaceId, pageId) });
      // A patched live version updates store_pages.blocks too — refresh
      // the page list so the editor's mirror is current.
      qc.invalidateQueries({ queryKey: pagesKey(workspaceId) });
    },
  });
}

export function usePublishPageVersion(workspaceId, pageId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (versionId) =>
      api(`/storefront/pages/${pageId}/versions/${versionId}/publish`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: versionsKey(workspaceId, pageId) });
      qc.invalidateQueries({ queryKey: pagesKey(workspaceId) });
      // Publishing a version that staged a theme applies its chrome to
      // store_settings — refresh settings so the editor/overview reflect it.
      qc.invalidateQueries({ queryKey: settingsKey(workspaceId) });
    },
  });
}

export function useDeletePageVersion(workspaceId, pageId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (versionId) =>
      api(`/storefront/pages/${pageId}/versions/${versionId}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: versionsKey(workspaceId, pageId) }),
  });
}
