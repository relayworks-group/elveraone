import { useCallback, useEffect, useState } from 'react';

const FAVE_KEY = 'elvera_report_faves_v1';
const DEFAULT_FAVES = ['profit-and-loss', 'bas'];

// localStorage-backed favourites toggle for the report library.
// Hub renders pinned reports above the grouped list; report detail
// pages get a star toggle in the breadcrumb bar.
export function useFavorites() {
  const [faves, setFaves] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(FAVE_KEY) || 'null');
      return Array.isArray(stored) ? stored : DEFAULT_FAVES;
    } catch {
      return DEFAULT_FAVES;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(FAVE_KEY, JSON.stringify(faves));
    } catch {
      // private browsing / quota — silently skip; the toggle still
      // works in-session.
    }
  }, [faves]);

  const toggle = useCallback((id) => {
    setFaves((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }, []);
  const isFav = useCallback((id) => faves.includes(id), [faves]);

  return { faves, toggle, isFav };
}
