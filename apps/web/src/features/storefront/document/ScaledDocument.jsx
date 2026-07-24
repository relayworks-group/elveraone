import { useLayoutEffect, useRef, useState } from 'react';
import { StoreDocument } from './StoreDocument';

/**
 * Width-aware, non-interactive miniature of a storefront document. CSS
 * `zoom` scales layout height too, so the crop shows a real top-of-page
 * view (and stays scrollable when `fullHeight`). Used by the theme
 * gallery and the Storefront overview card.
 */
export function ScaledDocument({
  settings,
  sections,
  ctx,
  designWidth = 1240,
  heightRatio = 0.8,
  fullHeight = false,
}) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const zoom = w ? w / designWidth : 1;
  return (
    <div
      ref={ref}
      className="relative w-full overflow-hidden bg-white pointer-events-none select-none"
      style={fullHeight ? undefined : { height: w ? Math.round(w * heightRatio) : 320 }}
    >
      <div style={{ zoom, width: designWidth }}>
        <StoreDocument settings={settings} sections={sections} chrome ctx={ctx} />
      </div>
    </div>
  );
}
