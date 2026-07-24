// Where a workspace's public storefront lives. Used by the admin "View
// store" CTAs, the Overview domain line, the editor URL bar, and the
// Settings domain rows. One source of truth so these can never drift.
//
// VITE_STOREFRONT_BASE_URL is the full origin of the storefront site
// (e.g. "http://localhost:5173" in dev, "https://shops.elveraone.com" in
// prod). Stores are served path-based at `<base>/store/<slug>` — which is
// exactly the route the SPA mounts. A merchant's custom_domain, when set,
// overrides everything and points at their own host.

/** Full origin of the storefront site, no trailing slash. '' = same origin. */
export function storefrontBaseUrl() {
  return (import.meta.env.VITE_STOREFRONT_BASE_URL || '').replace(/\/$/, '');
}

/** Full, clickable URL to the store's home page (custom domain wins). */
export function viewStoreUrl({ settings, workspace } = {}) {
  const slug = workspace?.slug;

  if (settings?.custom_domain) {
    const host = settings.custom_domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${host}/`;
  }

  if (!slug) return null;
  const base = storefrontBaseUrl();
  return base ? `${base}/store/${slug}` : `/store/${slug}`;
}

/**
 * Human-readable host+path to *display* (URL bars, Overview domain line,
 * Settings default-domain row). Mirrors viewStoreUrl but without a protocol,
 * and never invents a domain.
 *
 * Pass `{ ignoreCustomDomain: true }` for the platform-assigned location
 * (the "Default" domain row, shown alongside any custom domain).
 */
export function storeHost({ settings, workspace, ignoreCustomDomain = false } = {}) {
  const slug = workspace?.slug;

  if (!ignoreCustomDomain && settings?.custom_domain) {
    return settings.custom_domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }

  if (!slug) return 'your-store';

  const base = storefrontBaseUrl().replace(/^https?:\/\//, '');
  const host = base || (typeof window !== 'undefined' ? window.location.host : 'localhost');
  return `${host}/store/${slug}`;
}
