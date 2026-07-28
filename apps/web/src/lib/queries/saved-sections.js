import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Saved / reusable storefront sections (EPIC 13.11).
 *
 * Insertion goes through the server rather than cloning client-side: the
 * API mints real ULIDs, so a section dropped onto a page survives the
 * next save without the tmp- → ULID re-mint that would move the
 * merchant's selection out from under them.
 */

const key = (workspaceId) => ['saved-sections', workspaceId];

export function useSavedSections(workspaceId, { sectionType } = {}) {
  return useQuery({
    queryKey: [...key(workspaceId), sectionType || null],
    enabled: !!workspaceId,
    queryFn: () => {
      const qs = sectionType ? `?section_type=${encodeURIComponent(sectionType)}` : '';
      return api(`/storefront/sections${qs}`, { headers: { 'X-Workspace-Id': workspaceId } }).then(
        (r) => r.data,
      );
    },
  });
}

export function useSaveSection(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/storefront/sections', {
        method: 'POST',
        body,
        headers: { 'X-Workspace-Id': workspaceId },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useRenameSavedSection(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }) =>
      api(`/storefront/sections/${id}`, {
        method: 'PATCH',
        body: { name },
        headers: { 'X-Workspace-Id': workspaceId },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useDeleteSavedSection(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/storefront/sections/${id}`, {
        method: 'DELETE',
        headers: { 'X-Workspace-Id': workspaceId },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

/** Returns a freshly-cloned section ready to splice into the page. */
export function useInstantiateSavedSection(workspaceId) {
  return useMutation({
    mutationFn: (id) =>
      api(`/storefront/sections/${id}/instantiate`, {
        method: 'POST',
        headers: { 'X-Workspace-Id': workspaceId },
      }).then((r) => r.data),
  });
}
