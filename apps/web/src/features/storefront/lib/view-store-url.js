// Build the public URL for a workspace's storefront. Used by the "View
// store" CTAs across the storefront UI.
//
// Resolution order: custom domain → workspace slug on the platform host.
export function viewStoreUrl({ settings, workspace }) {
  if (settings?.custom_domain) {
    const host = settings.custom_domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${host}/`;
  }
  if (workspace?.slug) {
    // Platform-served storefront subdomain. In dev/staging the SPA host
    // becomes `store.<env>.elvera.shop`; locally it's still convenient to
    // open the same path on localhost (which the dev proxy can serve).
    return `https://${workspace.slug}.elvera.shop/`;
  }
  return null;
}
