import { useMutation, useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

const cKey = (workspaceId) => ['customers', workspaceId];
const sKey = (workspaceId) => ['customer-segments', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

// ── Customers ────────────────────────────────────────────────────

export function useCustomers(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...cKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage?.next_cursor || undefined,
    queryFn: async ({ pageParam }) =>
      api(`/customers${qs({ ...filters, cursor: pageParam, limit: filters.limit || 50 })}`, {
        headers: wsHeaders(workspaceId),
      }),
  });
}

export function flattenCustomers(query) {
  return (query?.data?.pages || []).flatMap((p) => p.data || []);
}

export function useCustomer(workspaceId, id) {
  return useQuery({
    queryKey: [...cKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: async () => {
      const res = await api(`/customers/${id}`, { headers: wsHeaders(workspaceId) });
      return res?.data || null;
    },
  });
}

export function useCreateCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/customers', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

export function useUpdateCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/customers/${id}`, { method: 'PATCH', headers: wsHeaders(workspaceId), body }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...cKey(workspaceId), 'detail', vars.id] });
    },
  });
}

export function useDeleteCustomer(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/customers/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: cKey(workspaceId) }),
  });
}

// ── Interactions ─────────────────────────────────────────────────

export function useInteractions(workspaceId, customerId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...cKey(workspaceId), 'detail', customerId, 'interactions', filters],
    enabled: !!workspaceId && !!customerId,
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage?.next_cursor || undefined,
    queryFn: async ({ pageParam }) =>
      api(
        `/customers/${customerId}/interactions${qs({ ...filters, cursor: pageParam, limit: filters.limit || 50 })}`,
        { headers: wsHeaders(workspaceId) },
      ),
  });
}

export function flattenInteractions(query) {
  return (query?.data?.pages || []).flatMap((p) => p.data || []);
}

// Orders for a customer — looks up by their email via the orders
// search query (`q=email`). Approximate; we'd add a dedicated filter
// if the precision ever matters.
export function useCustomerOrders(workspaceId, email) {
  return useQuery({
    queryKey: ['orders', workspaceId, 'by-email', email],
    enabled: !!workspaceId && !!email,
    queryFn: async () => {
      const res = await api(`/orders${qs({ q: email, limit: 50 })}`, {
        headers: wsHeaders(workspaceId),
      });
      // Belt-and-braces: only return rows whose contact_email truly
      // matches (the API's `q` does LIKE; we don't want a partial hit).
      const rows = res?.data || [];
      const norm = String(email).trim().toLowerCase();
      return rows.filter((o) => String(o.contact_email || '').toLowerCase() === norm);
    },
  });
}

export function useLogInteraction(workspaceId, customerId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api(`/customers/${customerId}/interactions`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: [...cKey(workspaceId), 'detail', customerId, 'interactions'],
      });
      // last_contact_date may have changed → refetch the customer.
      qc.invalidateQueries({ queryKey: [...cKey(workspaceId), 'detail', customerId] });
    },
  });
}

// ── Segments ─────────────────────────────────────────────────────

export function useSegments(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...sKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api(`/customer-segments${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || [];
    },
  });
}

export function useSegment(workspaceId, id) {
  return useQuery({
    queryKey: [...sKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: async () => {
      const res = await api(`/customer-segments/${id}`, { headers: wsHeaders(workspaceId) });
      return res?.data || null;
    },
  });
}

export function useCreateSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) =>
      api('/customer-segments', { method: 'POST', headers: wsHeaders(workspaceId), body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

export function useUpdateSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/customer-segments/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: sKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...sKey(workspaceId), 'detail', vars.id] });
    },
  });
}

export function useDeleteSegment(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) =>
      api(`/customer-segments/${id}`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: sKey(workspaceId) }),
  });
}

// Preview — POST /customer-segments/preview { match, rules } → { count, sample }
export function usePreviewSegment(workspaceId) {
  return useMutation({
    mutationFn: (criteria) =>
      api('/customer-segments/preview', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: criteria,
      }),
  });
}

export function useSegmentMembers(workspaceId, segmentId) {
  return useQuery({
    queryKey: [...sKey(workspaceId), 'detail', segmentId, 'members'],
    enabled: !!workspaceId && !!segmentId,
    queryFn: async () => {
      const res = await api(`/customer-segments/${segmentId}/members`, {
        headers: wsHeaders(workspaceId),
      });
      return res || { data: [], next_cursor: null, live: false };
    },
  });
}

export function useAddSegmentMembers(workspaceId, segmentId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (customer_ids) =>
      api(`/customer-segments/${segmentId}/members`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: { customer_ids },
      }),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: [...sKey(workspaceId), 'detail', segmentId, 'members'],
      });
      qc.invalidateQueries({ queryKey: [...sKey(workspaceId), 'detail', segmentId] });
    },
  });
}

export function useRemoveSegmentMembers(workspaceId, segmentId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (customer_ids) =>
      api(`/customer-segments/${segmentId}/members`, {
        method: 'DELETE',
        headers: wsHeaders(workspaceId),
        body: { customer_ids },
      }),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: [...sKey(workspaceId), 'detail', segmentId, 'members'],
      });
      qc.invalidateQueries({ queryKey: [...sKey(workspaceId), 'detail', segmentId] });
    },
  });
}
