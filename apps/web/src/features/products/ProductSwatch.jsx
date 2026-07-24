import { cn } from '@/lib/cn';
import { LazyImage } from '@/components/ui/lazy-image';

// Soft palettes used when a product has no image — keep the catalogue visually
// coherent even before the user uploads photos. Pick gradient stops
// deterministically off the SKU so re-renders are stable.
const PALETTE = [
  '#fde68a',
  '#fcd34d',
  '#fdba74',
  '#fb923c',
  '#fca5a5',
  '#f87171',
  '#f9a8d4',
  '#c4b5fd',
  '#a5b4fc',
  '#93c5fd',
  '#67e8f9',
  '#86efac',
];

const SIZES = {
  xs: 'w-8 h-8 text-[8px]',
  sm: 'w-10 h-10 text-[9px]',
  md: 'w-14 h-14 text-[10px]',
  lg: 'w-full aspect-square text-3xl',
};

function hashKey(key = '') {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = key.charCodeAt(i) + ((h << 5) - h);
  return Math.abs(h);
}

export function ProductSwatch({ product, size = 'md', className }) {
  const seed = product?.sku || product?.name || 'unnamed';
  const h = hashKey(seed);
  const c1 = PALETTE[h % PALETTE.length];
  const c2 = PALETTE[(h >> 4) % PALETTE.length];
  const c2Final = c2 === c1 ? PALETTE[(h + 1) % PALETTE.length] : c2;
  const mono = (product?.name || product?.sku || '?').slice(0, 2).toUpperCase();

  const gradient = (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ background: `linear-gradient(135deg, ${c1}, ${c2Final})` }}
    >
      <span className="font-mono font-bold text-white/85 tracking-wider">{mono}</span>
    </div>
  );

  return (
    <div className={cn('relative overflow-hidden shrink-0 rounded-md', SIZES[size], className)}>
      {product?.image_url ? (
        <LazyImage
          src={product.image_url}
          alt={product.name || ''}
          className="rounded-none"
          fallback={gradient}
        />
      ) : (
        gradient
      )}
    </div>
  );
}
