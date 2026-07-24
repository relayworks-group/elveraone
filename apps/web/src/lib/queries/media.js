import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { uploadImageDetailed } from '@/lib/upload';

const mKey = (workspaceId) => ['media', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

export function useMediaAssets(workspaceId, q = '') {
  return useQuery({
    queryKey: [...mKey(workspaceId), q],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/media${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
        headers: wsHeaders(workspaceId),
      });
      return res.data || [];
    },
  });
}

export function useRenameMediaAsset(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }) =>
      api(`/media/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: { name } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: mKey(workspaceId) }),
  });
}

export function useDeleteMediaAsset(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/media/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: mKey(workspaceId) }),
  });
}

/**
 * Upload an image to S3 (presigned, `store_asset` purpose) AND record it in
 * the media library so it appears in the Library tab and the editor's
 * picker. Returns the catalogue row ({ url, … }). The key and dimensions
 * come from the upload pipeline itself — what was actually stored, not the
 * source file.
 */
export async function uploadToLibrary(file, workspaceId, queryClient) {
  const { url, key, blob, width, height } = await uploadImageDetailed(file, 'store_asset', workspaceId);
  const res = await api('/media', {
    method: 'POST',
    headers: wsHeaders(workspaceId),
    body: {
      name: (file.name || 'image').replace(/\.[a-z0-9]+$/i, '') || 'image',
      url,
      key,
      content_type: blob.type || null,
      size: blob.size || null,
      width,
      height,
    },
  });
  queryClient?.invalidateQueries({ queryKey: mKey(workspaceId) });
  return res.data;
}
