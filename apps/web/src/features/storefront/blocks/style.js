// Translate a block's `style` object into a CSS-property object the
// renderer can spread onto its outer container. We deliberately keep this
// thin and predictable — only the documented keys map through, never
// arbitrary CSS.

export function resolveBlockStyle(style, fallback = {}) {
  const s = style || {};
  return {
    backgroundColor: s.bg_color || fallback.bg_color,
    color: s.text_color || fallback.text_color,
    fontFamily: s.font_family || fallback.font_family,
    fontSize: s.font_size || fallback.font_size,
    textAlign: s.align || fallback.align,
    minHeight: s.height || fallback.height,
    paddingTop: s.padding_y || fallback.padding_y,
    paddingBottom: s.padding_y || fallback.padding_y,
  };
}

// True when the override looks "dark" (hex starts with 0–7). Lets the
// renderer pick a readable text colour even if the user only sets a bg.
export function isDarkBg(hex) {
  if (typeof hex !== 'string') return false;
  const m = hex.replace('#', '');
  if (m.length !== 6) return false;
  const r = parseInt(m.slice(0, 2), 16);
  const g = parseInt(m.slice(2, 4), 16);
  const b = parseInt(m.slice(4, 6), 16);
  // Standard luma; <130 reads as dark.
  return 0.299 * r + 0.587 * g + 0.114 * b < 130;
}
