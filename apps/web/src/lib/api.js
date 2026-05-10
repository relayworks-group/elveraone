const API_URL = import.meta.env.VITE_API_URL || '/v1';

let isRefreshing = false;
let refreshPromise = null;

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

  // If 401 and not already a refresh/login request, try refreshing the token
  if (res.status === 401 && !path.includes('/auth/refresh') && !path.includes('/auth/login')) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      // Retry the original request with the new access token cookie
      res = await doFetch();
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
