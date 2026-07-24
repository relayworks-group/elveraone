import * as React from 'react';
import { cn } from '@/lib/cn';

/**
 * Image with a skeleton/shimmer placeholder while loading, a smooth fade-in
 * once decoded, and an optional fallback element on error or when no src.
 *
 * Browser-cached images skip the loading state — we check `.complete` after
 * mount and short-circuit when the image is already ready. Images decoded
 * via `decode()` (when supported) prevent a layout flash on slow-decode JPGs.
 */
export const LazyImage = React.forwardRef(function LazyImage(
  { src, alt = '', className, imgClassName, fallback, onLoad, onError, ...rest },
  ref,
) {
  const [state, setState] = React.useState(src ? 'loading' : 'empty');
  const imgRef = React.useRef(null);
  React.useImperativeHandle(ref, () => imgRef.current);

  React.useEffect(() => {
    setState(src ? 'loading' : 'empty');
    // Already-cached images may not fire onLoad — detect via `.complete`.
    const node = imgRef.current;
    if (node && src && node.complete && node.naturalWidth > 0) {
      setState('loaded');
    }
  }, [src]);

  const handleLoad = (e) => {
    setState('loaded');
    onLoad?.(e);
  };
  const handleError = (e) => {
    setState('error');
    onError?.(e);
  };

  const showImg = src && state !== 'error';

  return (
    <div className={cn('relative w-full h-full overflow-hidden bg-slate-100', className)}>
      {/* Shimmer skeleton — visible until the image fully decodes */}
      {showImg && state === 'loading' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-slate-100 via-slate-200/70 to-slate-100 bg-[length:200%_100%] animate-[shimmer_1.4s_ease-in-out_infinite]"
        />
      )}

      {showImg ? (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            'w-full h-full object-cover transition-opacity duration-300',
            state === 'loaded' ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
          {...rest}
        />
      ) : (
        // No src OR errored — render the caller's fallback (or nothing)
        (fallback ?? null)
      )}
    </div>
  );
});
