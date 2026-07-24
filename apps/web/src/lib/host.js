/**
 * Helpers for the apex-vs-app routing split.
 *
 * The same SPA build is served on three domains:
 *   - elveraone.com          (apex)     → marketing landing page only
 *   - app.elveraone.com      (prod)     → full app
 *   - staging.elveraone.com  (staging)  → full app
 *   - localhost / 127.0.0.1  (dev)      → full app
 *
 * On apex we want the marketing page at `/` and we want every other path
 * (e.g. /login, /register) to bounce to the corresponding URL on the app
 * subdomain. This keeps auth cookies, CSP, and CORS scoped to one host.
 */

const APEX_HOSTS = new Set(['elveraone.com', 'www.elveraone.com']);

const FALLBACK_APP_ORIGIN = 'https://app.elveraone.com';

export function isApex() {
  if (typeof window === 'undefined') return false;
  return APEX_HOSTS.has(window.location.hostname);
}

/** Origin of the full-app SPA (no trailing slash). */
export function appOrigin() {
  // Allow override per env (e.g. https://staging.elveraone.com for a staged apex).
  const fromEnv = import.meta.env.VITE_APP_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  return FALLBACK_APP_ORIGIN;
}

/**
 * Build a link to a path on the app subdomain. If we're already on the app
 * subdomain, returns a same-origin path so react-router handles it.
 */
export function appUrl(path = '/') {
  if (!isApex()) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${appOrigin()}${cleanPath}`;
}
