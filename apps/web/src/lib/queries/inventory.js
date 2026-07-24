import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

const iKey = (workspaceId) => ['inventory', workspaceId];
const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

function qs(params) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    s.set(k, String(v));
  }
  const out = s.toString();
  return out ? `?${out}` : '';
}

/**
 * Per-product on-hand + forecast shortfall.
 *
 * Filters:
 *   q                — search term (name / SKU)
 *   low_stock_only   — `true` to filter to is_low_stock rows
 *   months_of_cover  — buffer in months; default 1. The forecast
 *                      shortfall is max(0, avg_monthly_sales * cover − stock).
 *
 * `avg_monthly_sales` is currently 0 for every product because the
 * 30-day order aggregate it depends on hasn't shipped yet — see
 * apps/api/src/modules/inventory/inventory.service.js. Until then,
 * the forecast columns show zero everywhere; the on-hand and
 * is_low_stock fields are accurate today.
 */
export function useInventory(workspaceId, filters = {}) {
  return useQuery({
    queryKey: [...iKey(workspaceId), filters],
    enabled: !!workspaceId,
    queryFn: () =>
      api(`/inventory${qs(filters)}`, {
        headers: wsHeaders(workspaceId),
      }),
    select: (r) => ({
      rows: r?.data || [],
      next_cursor: r?.next_cursor || null,
      months_of_cover: r?.months_of_cover ?? 1,
    }),
    keepPreviousData: true,
  });
}
