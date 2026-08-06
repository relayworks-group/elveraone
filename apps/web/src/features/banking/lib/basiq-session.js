const KEY = 'elvera:basiq:pending';

/**
 * Remember the pending connection across the Basiq consent redirect.
 *
 * The redirect is a full page load, so React state is gone by the time the
 * merchant returns. sessionStorage (not localStorage) so it dies with the tab.
 *
 * Every access is wrapped: Safari in private mode throws on sessionStorage, and
 * a storage failure must degrade to "finalise without the id" — the server can
 * still resolve the workspace's pending connection — rather than break the flow.
 */
export function stashPendingConnection(payload) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* private mode — the server-side fallback covers us */
  }
}

export function readPendingConnection() {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearPendingConnection() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clean up */
  }
}
