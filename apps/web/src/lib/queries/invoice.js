import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api, apiBlob, downloadBlob } from '@/lib/api';

const iKey = (workspaceId) => ['invoices', workspaceId];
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

// Cursor-paginated invoice list. Filter bag matches InvoiceQuerySchema:
//   { q, status, customer, issue_from, issue_to, due_from, due_to, limit }
export function useInvoices(workspaceId, filters = {}) {
  return useInfiniteQuery({
    queryKey: [...iKey(workspaceId), 'list', filters],
    enabled: !!workspaceId,
    initialPageParam: undefined,
    queryFn: async ({ pageParam }) => {
      const qs = buildQueryString({ ...filters, cursor: pageParam });
      return api(`/invoices${qs}`, { headers: wsHeaders(workspaceId) });
    },
    getNextPageParam: (last) => last?.next_cursor ?? undefined,
  });
}

export function flattenInvoices(query) {
  return query.data?.pages?.flatMap((p) => p.data || []) || [];
}

// Lightweight count of unpaid invoices for the sidebar badge.
// "Unpaid" = sent + partial + overdue (everything that's still
// outstanding). We hit each status once with limit=200 and sum the
// returned page lengths — anything beyond 200 per bucket would
// require a dedicated /invoices/counts endpoint; for the badge,
// showing "99+" via a cap is plenty.
export function useUnpaidInvoiceCount(workspaceId) {
  return useQuery({
    queryKey: [...iKey(workspaceId), 'unpaid-count'],
    enabled: !!workspaceId,
    // Refresh every 60s so a freshly-paid invoice updates the badge
    // without forcing the user to reload.
    staleTime: 60_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const fetchOne = async (status) => {
        const res = await api(`/invoices?status=${status}&limit=200`, {
          headers: wsHeaders(workspaceId),
        });
        return res?.data?.length || 0;
      };
      const [sent, partial, overdue] = await Promise.all([
        fetchOne('sent'),
        fetchOne('partial'),
        fetchOne('overdue'),
      ]);
      return sent + partial + overdue;
    },
  });
}

export function useInvoice(workspaceId, id) {
  return useQuery({
    queryKey: [...iKey(workspaceId), 'detail', id],
    enabled: !!workspaceId && !!id,
    queryFn: async () => {
      const res = await api(`/invoices/${id}`, { headers: wsHeaders(workspaceId) });
      return res?.data;
    },
  });
}

export function useCreateInvoice(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values) =>
      api('/invoices', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: iKey(workspaceId) }),
  });
}

export function useUpdateInvoice(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...values }) =>
      api(`/invoices/${id}`, {
        method: 'PATCH',
        headers: wsHeaders(workspaceId),
        body: values,
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: iKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...iKey(workspaceId), 'detail', vars.id] });
    },
  });
}

export function useDeleteInvoice(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/invoices/${id}`, { method: 'DELETE', headers: wsHeaders(workspaceId) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: iKey(workspaceId) }),
  });
}

// INV-103 — approve a draft without sending.
export function useApproveInvoice(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/invoices/${id}/approve`, { method: 'POST', headers: wsHeaders(workspaceId) }),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: iKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...iKey(workspaceId), 'detail', id] });
    },
  });
}

// GET /v1/invoices/:id/pdf — fetches the rendered PDF and triggers
// a browser download. We can't use a plain `<a href>` because the
// endpoint needs the X-Workspace-Id header.
export function useDownloadInvoicePdf(workspaceId) {
  return useMutation({
    mutationFn: async ({ id, invoice_number }) => {
      const blob = await apiBlob(`/invoices/${id}/pdf?download=1`, {
        headers: wsHeaders(workspaceId),
      });
      downloadBlob(blob, `${invoice_number || 'invoice'}.pdf`);
      return { ok: true };
    },
  });
}

// POST /v1/invoices/:id/send — server renders PDF, emails customer.
// `body` is { to?, cc?, subject?, message? } — all optional.
export function useSendInvoice(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/invoices/${id}/send`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: iKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...iKey(workspaceId), 'detail', vars.id] });
    },
  });
}

// POST /v1/invoices/:id/mark-paid — Jira 5.3.
// Body: { amount, payment_date, bank_account_id, payment_method?,
//         reference?, note? }
export function useMarkInvoicePaid(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/invoices/${id}/mark-paid`, {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body,
      }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: iKey(workspaceId) });
      qc.invalidateQueries({ queryKey: [...iKey(workspaceId), 'detail', vars.id] });
      // Account balances + journal list change as a side-effect.
      qc.invalidateQueries({ queryKey: ['accounts', workspaceId] });
    },
  });
}

// Bank-account picker uses the chart-of-accounts list filtered to
// assets. Cached so the dropdown doesn't refetch on every modal open.
export function useAssetAccounts(workspaceId) {
  return useQuery({
    queryKey: ['accounts', workspaceId, 'list', { type: 'asset' }],
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await api('/accounts?type=asset', {
        headers: wsHeaders(workspaceId),
      });
      return res?.data || [];
    },
  });
}
