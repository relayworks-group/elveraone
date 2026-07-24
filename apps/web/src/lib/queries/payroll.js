import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const staffKey = (workspaceId) => ['payroll', 'staff', workspaceId];
const payrunKey = (workspaceId) => ['payroll', 'payruns', workspaceId];
const superKey = (workspaceId) => ['payroll', 'super', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function buildQueryString(params) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    search.set(k, String(v));
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

function flatten(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

// ── Staff ──
export function useStaff(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...staffKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/payroll/staff${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export const flattenStaff = flatten;

export function useStaffMember(workspaceId, id) {
  return useQuery({
    queryKey: [...staffKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () => api(`/payroll/staff/${id}`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreateStaff(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/payroll/staff', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKey(workspaceId) }),
  });
}

export function useUpdateStaff(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/payroll/staff/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKey(workspaceId) }),
  });
}

export function useDeleteStaff(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/payroll/staff/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKey(workspaceId) }),
  });
}

// ── Pay runs ──
export function usePayruns(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...payrunKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/payroll/payruns${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export const flattenPayruns = flatten;

export function usePayrun(workspaceId, id) {
  return useQuery({
    queryKey: [...payrunKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: () =>
      api(`/payroll/payruns/${id}`, { headers: wsHeaders(workspaceId) }).then((r) => r.data),
  });
}

export function useCreatePayrun(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/payroll/payruns', { method: 'POST', headers: wsHeaders(workspaceId), body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: payrunKey(workspaceId) }),
  });
}

export function useProcessPayrun(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/payroll/payruns/${id}/process`, { method: 'POST', headers: wsHeaders(workspaceId) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: payrunKey(workspaceId) });
      qc.invalidateQueries({ queryKey: superKey(workspaceId) });
    },
  });
}

export function useMarkPayrunPaid(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/payroll/payruns/${id}/mark-paid`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: payrunKey(workspaceId) }),
  });
}

// ── Super contributions ──
export function useSuperContributions(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...superKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      api(`/payroll/super-contributions${buildQueryString({ ...filters, cursor: pageParam })}`, {
        headers: wsHeaders(workspaceId),
      }),
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}
export const flattenSuper = flatten;

export function useMarkSuperPaid(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/payroll/super-contributions/${id}/mark-paid`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: superKey(workspaceId) }),
  });
}
