import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') s.set(k, v);
  }
  const str = s.toString();
  return str ? `?${str}` : '';
}

// ── Staff ──
export function useStaff(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: ['staff', workspaceId, filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/staff${qs({ ...filters, cursor: pageParam })}`, { headers: wsHeaders(workspaceId) }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export function useCreateStaff(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/staff', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['staff', workspaceId] }),
  });
}
export function useUpdateStaff(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/staff/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['staff', workspaceId] }),
  });
}
export function useDeleteStaff(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/staff/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['staff', workspaceId] }),
  });
}
// Single staff record — includes leave balances + YTD figures.
export function useStaffDetail(workspaceId, id) {
  return useQuery({
    queryKey: ['staff', workspaceId, 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/staff/${id}`, { headers: wsHeaders(workspaceId) }),
  });
}

// ── Pay runs ──
export function usePayruns(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: ['payruns', workspaceId, filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/payruns${qs({ ...filters, cursor: pageParam })}`, { headers: wsHeaders(workspaceId) }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export function usePayrun(workspaceId, id) {
  return useQuery({
    queryKey: ['payruns', workspaceId, 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/payruns/${id}`, { headers: wsHeaders(workspaceId) }),
  });
}
export function useCreatePayrun(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/payruns', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['payruns', workspaceId] }),
  });
}
export function useProcessPayrun(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/payruns/${id}/process`, { method: 'POST', headers: wsHeaders(workspaceId), body: {} }),
    onSuccess: () => {
      // Processing accrues leave and updates YTD, so refresh staff too.
      c.invalidateQueries({ queryKey: ['payruns', workspaceId] });
      c.invalidateQueries({ queryKey: ['staff', workspaceId] });
    },
  });
}
export function useMarkPayrunPaid(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      api(`/payruns/${id}/mark-paid`, { method: 'POST', headers: wsHeaders(workspaceId), body: body || {} }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['payruns', workspaceId] }),
  });
}
export function useLodgeStp(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/payruns/${id}/lodge-stp`, { method: 'POST', headers: wsHeaders(workspaceId), body: {} }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['payruns', workspaceId] }),
  });
}

// ── Super contributions ──
export function useSuperContributions(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: ['super-contributions', workspaceId, filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/super-contributions${qs({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export function useCreateSuperContribution(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/super-contributions', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['super-contributions', workspaceId] }),
  });
}
export function useMarkSuperPaid(workspaceId) {
  const c = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      api(`/super-contributions/${id}/mark-paid`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: body || {},
      }),
    onSuccess: () => c.invalidateQueries({ queryKey: ['super-contributions', workspaceId] }),
  });
}
