import { createContext, useContext } from 'react';
import { DEFAULT_THEME } from '@elvera/shared';

/**
 * Theme resolution for the storefront document renderer. The theme lives
 * on store_settings.theme (nullable → DEFAULT_THEME), and every section
 * picks one of its four colour schemes (s1–s4).
 */

export function resolveTheme(settings) {
  const t = settings?.theme;
  if (!t) return DEFAULT_THEME;
  // Defensive merge — older rows may miss newly-added tokens.
  return {
    ...DEFAULT_THEME,
    ...t,
    button: { ...DEFAULT_THEME.button, ...(t.button || {}) },
    schemes: Array.isArray(t.schemes) && t.schemes.length === 4 ? t.schemes : DEFAULT_THEME.schemes,
  };
}

export function schemeOf(theme, schemeId) {
  return theme.schemes.find((s) => s.id === schemeId) || theme.schemes[0];
}

/**
 * A translucent tint of a hex colour (#RRGGBB → #RRGGBBAA). Used by the
 * layout archetypes for hairlines, soft panels and accent washes that need
 * to sit on any scheme background.
 */
export function tint(hex, alpha) {
  if (typeof hex !== 'string' || hex[0] !== '#' || hex.length < 7) return hex;
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return hex.slice(0, 7) + a;
}

const SHADOWS = {
  none: 'none',
  sm: '0 1px 2px rgba(15,23,42,0.06), 0 1px 3px rgba(15,23,42,0.05)',
  md: '0 4px 6px -1px rgba(15,23,42,0.08), 0 2px 4px -2px rgba(15,23,42,0.06)',
  lg: '0 12px 24px -6px rgba(15,23,42,0.14), 0 6px 12px -8px rgba(15,23,42,0.10)',
};

export function shadowCss(theme) {
  return SHADOWS[theme.shadow] || SHADOWS.sm;
}

/** Inline style for a theme button within a scheme. */
export function buttonStyle(theme, scheme, variant = 'primary') {
  const base = {
    borderRadius: theme.button.radius,
    fontFamily: stack(theme.bodyFont),
  };
  if (variant === 'ghost') {
    return { ...base, background: 'transparent', color: scheme.text, border: `1.5px solid ${scheme.text}` };
  }
  if (theme.button.style === 'outline') {
    return { ...base, background: 'transparent', color: scheme.btnBg, border: `1.5px solid ${scheme.btnBg}` };
  }
  return { ...base, background: scheme.btnBg, color: scheme.btnText, border: '1.5px solid transparent' };
}

const SERIFS = ['Newsreader', 'Fraunces', 'Playfair Display', 'DM Serif Display', 'Georgia'];

export function stack(font) {
  if (!font) return undefined;
  if (/mono/i.test(font)) return `'${font}', ui-monospace, monospace`;
  if (SERIFS.some((f) => f.toLowerCase() === font.toLowerCase()) || /serif/i.test(font)) {
    return `'${font}', Georgia, serif`;
  }
  return `'${font}', system-ui, sans-serif`;
}

/** Section paddings scaled by the theme's space token. */
export function sectionPad(section, theme) {
  const k = Number(theme.space) || 1;
  return {
    paddingTop: Math.round((section.padTop ?? 56) * k),
    paddingBottom: Math.round((section.padBottom ?? 56) * k),
  };
}

const ThemeContext = createContext(DEFAULT_THEME);
export const ThemeProvider = ThemeContext.Provider;
export function useTheme() {
  return useContext(ThemeContext);
}
