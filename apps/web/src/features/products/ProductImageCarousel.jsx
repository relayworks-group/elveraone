import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { LazyImage } from '@/components/ui/lazy-image';
import { I } from '@/components/ui/icon';
import { ProductSwatch } from './ProductSwatch';

const AUTOPLAY_MS = 3500;

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Square image carousel for product cards + previews. Aggregates the primary
 * `image_url` and the `images[]` gallery into a single ordered list and
 * lets the user step through with arrows, dots, or keyboard.
 *
 * If there are no images, falls back to the gradient `<ProductSwatch>` so
 * the slot never collapses.
 *
 * @param {{
 *   product: { image_url?: string|null, images?: string[]|null, name?: string, sku?: string },
 *   className?: string,
 *   rounded?: string,         tailwind class e.g. 'rounded-none rounded-t-xl'
 * }} props
 */
export function ProductImageCarousel({
  product,
  className,
  rounded = 'rounded-md',
  autoplay = true,
  intervalMs = AUTOPLAY_MS,
}) {
  const slides = useMemo(() => {
    const all = [product?.image_url, ...(product?.images || [])]
      .filter((u) => typeof u === 'string' && u.trim())
      // de-dupe in case the primary also appears in the gallery
      .filter((u, i, arr) => arr.indexOf(u) === i);
    return all;
  }, [product?.image_url, product?.images]);

  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    reduceMotionRef.current = prefersReducedMotion();
  }, []);

  // Clamp when slides shrink (e.g. user removed an image while we were on it)
  useEffect(() => {
    if (idx >= slides.length) setIdx(Math.max(0, slides.length - 1));
  }, [slides.length, idx]);

  // Auto-advance. Single image and reduced-motion users → no timer.
  useEffect(() => {
    if (!autoplay || paused || slides.length < 2 || reduceMotionRef.current) return;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % slides.length);
    }, intervalMs);
    return () => clearInterval(t);
  }, [autoplay, paused, slides.length, intervalMs]);

  if (slides.length === 0) {
    return <ProductSwatch product={product} size="lg" className={cn(rounded, className)} />;
  }

  const single = slides.length === 1;
  const go = (dir) => {
    setIdx((i) => {
      const next = i + dir;
      if (next < 0) return slides.length - 1;
      if (next >= slides.length) return 0;
      return next;
    });
  };

  // Stop card-level click handlers when interacting with controls
  const stop = (e) => e.stopPropagation();

  return (
    <div
      className={cn(
        'relative w-full aspect-square overflow-hidden group/carousel bg-slate-100',
        rounded,
        className,
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Stack the slides so we don't restart LazyImage's loading state on swap */}
      {slides.map((src, i) => (
        <div
          key={src}
          aria-hidden={i !== idx}
          className={cn(
            'absolute inset-0 transition-opacity duration-200',
            i === idx ? 'opacity-100' : 'opacity-0 pointer-events-none',
          )}
        >
          <LazyImage src={src} alt={product?.name || ''} className="rounded-none" />
        </div>
      ))}

      {!single && (
        <>
          {/* Prev / next arrows — show on hover for desktop, always on touch */}
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              go(-1);
            }}
            aria-label="Previous image"
            className="absolute left-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 backdrop-blur shadow-sm border border-slate-200 text-slate-700 flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            <I.chevLeft size={14} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              go(1);
            }}
            aria-label="Next image"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 backdrop-blur shadow-sm border border-slate-200 text-slate-700 flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            <I.chevRight size={14} />
          </button>

          {/* Indicator dots */}
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full bg-black/30 backdrop-blur"
            onClick={stop}
          >
            {slides.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={(e) => {
                  stop(e);
                  setIdx(i);
                }}
                aria-label={`Image ${i + 1} of ${slides.length}`}
                aria-current={i === idx}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  i === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/85',
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
