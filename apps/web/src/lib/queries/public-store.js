import { useQuery } from '@tanstack/react-query';

// Public storefront data layer. Hits /v1/public/* with NO auth — these are
// unauthenticated endpoints. Tenant is identified by the `X-Storefront-Slug`
// header (the public API also accepts a custom-domain Host, but in the SPA we
// always know the slug from the route).
//
// Deliberately does NOT reuse the authed `api()` helper: that one sends
// credentials and runs the token-refresh / session-expired machinery, which
// must never fire on the public site.
const API_URL = import.meta.env.VITE_API_URL || '/v1';

async function publicFetch(path, { slug, signal } = {}) {
  const res = await fetch(`${API_URL}/public${path}`, {
    headers: slug ? { 'X-Storefront-Slug': slug } : {},
    signal,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}

function qs(params) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === '') continue;
    s.set(k, String(v));
  }
  const out = s.toString();
  return out ? `?${out}` : '';
}

const key = (slug, ...rest) => ['public-store', slug, ...rest];

/** Store identity (workspace + public settings projection) by slug. */
export function usePublicStore(slug) {
  return useQuery({
    queryKey: key(slug, 'store'),
    enabled: !!slug,
    queryFn: ({ signal }) => publicFetch(`/stores/${slug}`, { slug, signal }),
    select: (r) => r?.data,
    retry: false,
  });
}

/**
 * A page by type, with an optional slug for category overrides / custom pages.
 * Returns null-ish on 404 (caller decides whether that's an error).
 */
export function usePublicPage(slug, pageType, pageSlug = '') {
  return useQuery({
    queryKey: key(slug, 'page', pageType, pageSlug),
    enabled: !!slug && !!pageType,
    queryFn: ({ signal }) =>
      publicFetch(`/pages/${pageType}${qs({ slug: pageSlug })}`, { slug, signal }),
    select: (r) => r?.data,
    retry: false,
  });
}

/** Product list (active + website-visible, enforced server-side). */
export function usePublicProducts(slug, filters = {}) {
  return useQuery({
    queryKey: key(slug, 'products', filters),
    enabled: !!slug,
    queryFn: ({ signal }) => publicFetch(`/products${qs(filters)}`, { slug, signal }),
    select: (r) => ({ data: r?.data || [], next_cursor: r?.next_cursor || null }),
    retry: false,
  });
}

/** Single product by id/slug. */
export function usePublicProduct(slug, productSlug) {
  return useQuery({
    queryKey: key(slug, 'product', productSlug),
    enabled: !!slug && !!productSlug,
    queryFn: ({ signal }) => publicFetch(`/products/${productSlug}`, { slug, signal }),
    select: (r) => r?.data,
    retry: false,
  });
}

/** All categories for the store. */
export function usePublicCategories(slug) {
  return useQuery({
    queryKey: key(slug, 'categories'),
    enabled: !!slug,
    queryFn: ({ signal }) => publicFetch(`/categories`, { slug, signal }),
    select: (r) => r?.data || [],
    retry: false,
  });
}
