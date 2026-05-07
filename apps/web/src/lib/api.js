const API_URL = import.meta.env.VITE_API_URL || '/v1';

/**
 * Thin fetch wrapper with error normalisation.
 * Vite dev proxy forwards /v1 to localhost:3000.
 */
export async function api(path, options = {}) {
  const { body, headers: customHeaders, ...rest } = options;

  const res = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...customHeaders,
    },
    ...rest,
    body: body ? JSON.stringify(body) : undefined,
  });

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
