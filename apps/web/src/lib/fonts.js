/**
 * Storefront web-font helpers, shared by the public store shell and the
 * theme editor preview.
 *
 * Fonts are merchant-chosen (theme presets or the free-text setting), so
 * they load at runtime via a Google Fonts <link> rather than being bundled.
 */

const SERIF_FONTS = ['Newsreader', 'Fraunces', 'Playfair Display', 'DM Serif Display', 'Georgia'];

/** CSS font-family stack with a sensible generic fallback. */
export function fontStackFor(name) {
  if (!name) return undefined;
  if (/mono/i.test(name)) return `'${name}', ui-monospace, monospace`;
  if (SERIF_FONTS.some((f) => f.toLowerCase() === name.toLowerCase()) || /serif/i.test(name)) {
    return `'${name}', Georgia, serif`;
  }
  return `'${name}', system-ui, sans-serif`;
}

const loaded = new Set();

/**
 * Inject a Google Fonts stylesheet for `name` once per page. System fonts
 * (Georgia, etc.) and repeat calls are no-ops. Unknown names are harmless —
 * Google returns 400 and the CSS stack's fallback still applies.
 */
export function ensureGoogleFont(name) {
  if (!name || typeof document === 'undefined') return;
  if (/^(georgia|arial|helvetica|times|system-ui)$/i.test(name.trim())) return;
  const family = name.trim();
  if (loaded.has(family)) return;
  loaded.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(link);
}
