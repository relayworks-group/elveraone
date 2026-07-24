import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const authKey = {
  sessions: ['auth', 'sessions'],
  notificationPreferences: ['auth', 'notification-preferences'],
};

export function useSessions() {
  return useQuery({
    queryKey: authKey.sessions,
    queryFn: async () => {
      const res = await api('/auth/sessions');
      return res.data || [];
    },
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId) => api(`/auth/sessions/${sessionId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: authKey.sessions }),
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: authKey.notificationPreferences,
    queryFn: async () => {
      const res = await api('/auth/notification-preferences');
      return res.data || {};
    },
  });
}

export function useUpdateNotificationPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (preferences) =>
      api('/auth/notification-preferences', {
        method: 'PUT',
        body: { preferences },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: authKey.notificationPreferences }),
  });
}
