import { useQuery, useMutation } from '@tanstack/react-query';

const API_URL = import.meta.env.VITE_API_URL || '/v1';

async function publicFetch(path, { slug, signal, method = 'GET', body, headers = {} } = {}) {
  const hdrs = {
    ...(slug ? { 'X-Storefront-Slug': slug } : {}),
    ...headers,
  };
  if (body !== undefined) hdrs['Content-Type'] = 'application/json';
  const res = await fetch(`${API_URL}/public${path}`, {
    method,
    headers: hdrs,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    // Send/receive the customer session cookie (storefront accounts).
    credentials: 'include',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code;
    err.details = data?.error?.details;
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
    queryFn: ({ signal }) => publicFetch(`/pages/${pageType}${qs({ slug: pageSlug })}`, { slug, signal }),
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

/**
 * Validate a discount code against the current cart. Returns either
 * { valid: true, discount, eligible_subtotal, discount_amount, gift_lines }
 * or { valid: false, reason }. Used by the Checkout page's "Apply"
 * button so the customer sees the discount math BEFORE they're
 * redirected to Stripe.
 *
 * Note: this is a mutation in the UX sense (user clicks Apply), even
 * though the API itself is idempotent and never mutates state — we
 * use useMutation purely for the imperative ergonomic.
 */
export function useValidateDiscountCode(slug) {
  return useMutation({
    mutationFn: ({ code, lines, customer_email, channel = 'storefront' }) =>
      publicFetch(`/stores/${slug}/discount-codes/validate`, {
        slug,
        method: 'POST',
        body: { code, lines, customer_email, channel },
      }).then((r) => r?.data),
  });
}

// Best automatic (no-code) discount for the current cart, so the checkout page
// can show it before redirecting to Stripe.
export function useAutoDiscount(slug, lines, email) {
  return useQuery({
    queryKey: ['auto-discount', slug, lines, email || ''],
    enabled: !!slug && Array.isArray(lines) && lines.length > 0,
    queryFn: () =>
      publicFetch(`/stores/${slug}/auto-discount`, {
        slug,
        method: 'POST',
        body: { lines, customer_email: email || undefined },
      }).then((r) => r?.data?.discount || null),
  });
}

/**
 * Create a Stripe Checkout session. The server resolves products,
 * applies the discount, computes shipping + GST, creates a pending
 * Order, and returns { order_id, url, status }. The page redirects
 * the customer to `url` — Stripe handles the actual payment.
 *
 * Idempotency-Key is generated per submit attempt; resubmitting with
 * the same key returns the SAME Order + Stripe URL (the API enforces
 * this via Redis cache + DB unique index). We deliberately do NOT
 * send any prices in the body — the schema only accepts product_id +
 * qty, so even if the cart's display prices drift, the order is
 * created against server-resolved prices.
 */
export function useCreateCheckoutSession(slug) {
  return useMutation({
    mutationFn: ({ idempotencyKey, ...body }) =>
      publicFetch(`/stores/${slug}/checkout-sessions`, {
        slug,
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }).then((r) => r?.data),
  });
}

/** Newsletter signup — lands in the workspace's Customers, tagged. */
export function subscribeNewsletter(slug, email) {
  return publicFetch(`/stores/${slug}/newsletter`, { slug, method: 'POST', body: { email } });
}

/** Contact-form submission — logged on the customer timeline. */
export function submitContact(slug, fields) {
  return publicFetch(`/stores/${slug}/contact`, { slug, method: 'POST', body: { fields } });
}

// ── Storefront customer accounts ──
// Session is a signed HTTP-only cookie set by the API (credentials:'include'
// above). These power the AccountPage + the header's signed-in state.

/** Current signed-in customer for this store, or null when not signed in. */
export function useCustomerMe(slug) {
  return useQuery({
    queryKey: key(slug, 'customer', 'me'),
    enabled: !!slug,
    queryFn: async ({ signal }) => {
      try {
        const r = await publicFetch(`/stores/${slug}/auth/me`, { slug, signal });
        return r?.data || null;
      } catch (err) {
        if (err?.status === 401) return null; // not signed in is not an error
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

/** Orders for the signed-in customer (enabled only when signed in). */
export function useCustomerOrders(slug, enabled) {
  return useQuery({
    queryKey: key(slug, 'customer', 'orders'),
    enabled: !!slug && !!enabled,
    queryFn: ({ signal }) => publicFetch(`/stores/${slug}/auth/orders`, { slug, signal }),
    select: (r) => r?.data || [],
    retry: false,
  });
}

export function registerCustomer(slug, { name, email, password }) {
  return publicFetch(`/stores/${slug}/auth/register`, {
    slug,
    method: 'POST',
    body: { name, email, password },
  });
}

export function loginCustomer(slug, { email, password }) {
  return publicFetch(`/stores/${slug}/auth/login`, { slug, method: 'POST', body: { email, password } });
}

export function logoutCustomer(slug) {
  return publicFetch(`/stores/${slug}/auth/logout`, { slug, method: 'POST' });
}

/**
 * Order projection for the Payment Success page. Read-only — the
 * webhook is what flips `status`. Polls every 2s while `pending` so
 * the success view converges shortly after the customer is redirected
 * back from Stripe (typical webhook latency is < 5s). Polling stops
 * automatically once status becomes one of paid / cancelled / failed.
 *
 * `session_id` is the bearer credential for this read — the API 404s
 * if the pair (order_id, session_id) doesn't match a real order. We
 * never retry on a 404: the customer landed on the page with the
 * wrong query string, and re-fetching won't fix it.
 */
export function usePublicOrder(slug, orderId, sessionId) {
  return useQuery({
    queryKey: key(slug, 'order', orderId, sessionId),
    enabled: !!slug && !!orderId && !!sessionId,
    queryFn: ({ signal }) =>
      publicFetch(`/stores/${slug}/orders/${orderId}${qs({ session_id: sessionId })}`, {
        slug,
        signal,
      }),
    select: (r) => r?.data,
    retry: (failureCount, error) => {
      if (error?.status === 404) return false;
      return failureCount < 2;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.data?.status;
      return status && status !== 'pending' ? false : 2000;
    },
  });
}
