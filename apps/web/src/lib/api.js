const API_URL = import.meta.env.VITE_API_URL || '/v1';

let isRefreshing = false;
let refreshPromise = null;
let sessionExpiredFired = false;

/**
 * Paths that participate in the auth flow itself. Hitting 401 on these is
 * expected (bad credentials, missing token on first /me, etc.) and must NOT
 * trigger the "session expired" auto-logout — otherwise users get bounced
 * the moment they land on /login.
 */
const AUTH_BYPASS_PATHS = [
  '/auth/refresh',
  '/auth/login',
  '/auth/me',
  '/auth/register',
  '/auth/mfa/login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
];

function fireSessionExpired() {
  if (sessionExpiredFired) return;
  sessionExpiredFired = true;
  window.dispatchEvent(new CustomEvent('elvera:session-expired'));
  // Reset the flag after the AuthProvider has had a chance to process it,
  // so a future re-login can fire again if its session also expires.
  setTimeout(() => {
    sessionExpiredFired = false;
  }, 1000);
}

/**
 * Attempt to refresh the access token using the refresh token cookie.
 * Returns true if refresh succeeded, false otherwise.
 */
async function tryRefresh() {
  // Deduplicate concurrent refresh attempts
  if (isRefreshing) return refreshPromise;

  isRefreshing = true;
  refreshPromise = fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      isRefreshing = false;
      refreshPromise = null;
    });

  return refreshPromise;
}

/**
 * Thin fetch wrapper with error normalisation and automatic token refresh.
 * Vite dev proxy forwards /v1 to localhost:3000.
 */
export async function api(path, options = {}) {
  const { body, headers: customHeaders, ...rest } = options;

  const doFetch = () =>
    fetch(`${API_URL}${path}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...customHeaders,
      },
      ...rest,
      body: body ? JSON.stringify(body) : undefined,
    });

  let res = await doFetch();

  // If 401 and not already an auth-flow request, try refreshing the token
  const isAuthBypass = AUTH_BYPASS_PATHS.some((p) => path.startsWith(p));
  if (res.status === 401 && !isAuthBypass) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      // Retry the original request with the new access token cookie
      res = await doFetch();
    }
    // Refresh failed (or the retry also returned 401) — session is unrecoverable.
    if (res.status === 401) {
      fireSessionExpired();
    }
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.error?.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
}
