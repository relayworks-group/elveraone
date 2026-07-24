import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/**
 * Query keys are namespaced by workspace id so that switching workspaces
 * loads a fresh cache and never crosses tenant boundaries.
 */
export const wsKey = (workspaceId) => ({
  members: ['workspace', workspaceId, 'members'],
  invites: ['workspace', workspaceId, 'invites'],
  businessSettings: ['workspace', workspaceId, 'business-settings'],
});

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

export function useMembers(workspaceId) {
  return useQuery({
    queryKey: wsKey(workspaceId).members,
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api('/workspaces/members', { headers: wsHeaders(workspaceId) });
      return res.data || [];
    },
  });
}

export function useInvites(workspaceId) {
  return useQuery({
    queryKey: wsKey(workspaceId).invites,
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api('/workspaces/invites', { headers: wsHeaders(workspaceId) }).catch(() => ({
        data: [],
      }));
      return res.data || [];
    },
  });
}

export function useInviteMember(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ email, role }) =>
      api('/workspaces/members/invite', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { email, role },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wsKey(workspaceId).members });
      qc.invalidateQueries({ queryKey: wsKey(workspaceId).invites });
    },
  });
}

export function useChangeMemberRole(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }) =>
      api(`/workspaces/members/${memberId}/role`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: { role },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: wsKey(workspaceId).members }),
  });
}

export function useRemoveMember(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId) =>
      api(`/workspaces/members/${memberId}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: wsKey(workspaceId).members }),
  });
}

export function useBusinessSettings(workspaceId) {
  return useQuery({
    queryKey: wsKey(workspaceId).businessSettings,
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api('/workspaces/business-settings', { headers: wsHeaders(workspaceId) });
      return res.data || res;
    },
  });
}

export function useUpdateBusinessSettings(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/workspaces/business-settings', {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: wsKey(workspaceId).businessSettings }),
  });
}
