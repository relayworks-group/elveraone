import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { usePublicProduct, usePublicProducts, usePublicCategories } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';
import { PageBlocks } from './PageBlocks';

export function ProductDetailPage() {
  const { productSlug } = useParams();
  const { slug, storeBase, addItem } = useStore();
  const productQ = usePublicProduct(slug, productSlug);
  const categoriesQ = usePublicCategories(slug);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [variationId, setVariationId] = useState(null);

  const p = productQ.data;
  const variations = useMemo(() => (Array.isArray(p?.variations) ? p.variations : []), [p]);
  const hasVariations = variations.length > 0;

  // Preselect the first in-stock variation so the price shown is buyable.
  useEffect(() => {
    if (!hasVariations) {
      setVariationId(null);
      return;
    }
    setVariationId((cur) => {
      if (cur && variations.some((v) => v.id === cur)) return cur;
      const firstAvailable = variations.find((v) => v.in_stock) || variations[0];
      return firstAvailable?.id || null;
    });
  }, [hasVariations, variations]);

  // Reset transient state when navigating between products.
  useEffect(() => {
    setActiveImage(0);
    setQty(1);
  }, [productSlug]);

  if (productQ.isLoading) {
    return (
      <StoreChrome>
        <div className="min-h-[50vh] flex items-center justify-center text-slate-300">
          <I.loader size={24} className="animate-spin" />
        </div>
      </StoreChrome>
    );
  }

  if (productQ.isError || !p) {
    return (
      <StoreChrome>
        <div className="min-h-[50vh] flex flex-col items-center justify-center text-center px-6">
          <I.pkg size={28} className="text-slate-300 mb-3" />
          <h1 className="text-xl font-bold text-slate-900">Product not available</h1>
          <a href={storeBase} className="text-sm font-semibold text-slate-900 underline mt-3">
            Continue shopping
          </a>
        </div>
      </StoreChrome>
    );
  }

  const selected = hasVariations ? variations.find((v) => v.id === variationId) || null : null;
  const priced = selected || p;

  const gallery = [selected?.image_url, p.image_url, ...(Array.isArray(p.images) ? p.images : [])].filter(
    (src, i, arr) => Boolean(src) && arr.indexOf(src) === i,
  );
  const hasImages = gallery.length > 0;

  const onSale =
    priced.sale_price != null &&
    Number(priced.sale_price) > 0 &&
    Number(priced.sale_price) < Number(priced.price);
  const displayPrice = onSale ? Number(priced.sale_price) : Number(priced.price) || 0;
  const inStock = hasVariations ? (selected ? selected.in_stock !== false : false) : p.in_stock !== false;

  const category = (categoriesQ.data || []).find((c) => c.id === p.category_id);

  const handleAdd = () => {
    if (hasVariations && !selected) {
      toast.error('Pick an option first');
      return;
    }
    addItem(p, qty, selected);
  };

  return (
    <StoreChrome>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <nav className="text-xs text-slate-500 mb-6 flex items-center gap-1.5">
          <a href={storeBase} className="hover:text-slate-900">
            Home
          </a>
          {category ? (
            <>
              <I.chevRight size={11} className="text-slate-300" />
              <a href={`${storeBase}/category/${category.slug}`} className="hover:text-slate-900">
                {category.name}
              </a>
            </>
          ) : null}
          <I.chevRight size={11} className="text-slate-300" />
          <span className="text-slate-700">{p.name}</span>
        </nav>

        <div className="sf-2col">
          <div>
            <div className="relative aspect-square bg-slate-100 rounded-xl overflow-hidden">
              {hasImages ? (
                <img
                  src={gallery[Math.min(activeImage, gallery.length - 1)]}
                  alt={p.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <I.image size={48} />
                </div>
              )}
              {onSale && (
                <span className="absolute top-3 left-3 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700">
                  Sale
                </span>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-2 mt-3">
                {gallery.map((src, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-16 h-16 rounded-md overflow-hidden border-2 ${
                      i === Math.min(activeImage, gallery.length - 1)
                        ? 'border-slate-900'
                        : 'border-transparent'
                    }`}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h1 className="text-3xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
              {p.name}
            </h1>
            <div className="flex items-baseline gap-3 mt-3">
              <span className="text-2xl font-mono font-semibold">${displayPrice.toFixed(2)}</span>
              {onSale && (
                <span className="text-base text-slate-400 line-through font-mono">
                  ${Number(priced.price).toFixed(2)}
                </span>
              )}
            </div>

            <div className="mt-2">
              {inStock ? (
                <span className="text-xs font-medium text-emerald-600 inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> In stock
                </span>
              ) : (
                <span className="text-xs font-medium text-red-600 inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Out of stock
                </span>
              )}
            </div>

            {hasVariations && (
              <div className="mt-6">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  {variationLabel(p.variation_type)}
                  {selected ? <span className="text-slate-400 font-normal"> · {selected.name}</span> : null}
                </p>
                <div className="flex flex-wrap gap-2">
                  {variations.map((v) => {
                    const isSel = v.id === variationId;
                    const vOnSale =
                      v.sale_price != null &&
                      Number(v.sale_price) > 0 &&
                      Number(v.sale_price) < Number(v.price);
                    const vPrice = vOnSale ? Number(v.sale_price) : Number(v.price) || 0;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVariationId(v.id)}
                        disabled={v.in_stock === false}
                        className={cn(
                          'px-3.5 h-10 rounded-md border text-sm font-medium transition-colors inline-flex items-center gap-2',
                          isSel
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400',
                          v.in_stock === false && 'opacity-40 cursor-not-allowed line-through',
                        )}
                      >
                        {v.name}
                        <span className={cn('text-xs font-mono', isSel ? 'text-white/70' : 'text-slate-400')}>
                          ${vPrice.toFixed(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {p.description && (
              <p className="text-base text-slate-600 leading-relaxed mt-5 whitespace-pre-wrap">
                {p.description}
              </p>
            )}

            <div className="mt-7 flex items-stretch gap-3">
              <div className="inline-flex items-center rounded-md border border-slate-200 overflow-hidden">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-12 hover:bg-slate-50 text-slate-600"
                >
                  <I.minus size={13} className="mx-auto" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">{qty}</span>
                <button
                  onClick={() => setQty((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-12 hover:bg-slate-50 text-slate-600"
                >
                  <I.plus size={13} className="mx-auto" />
                </button>
              </div>
              <button
                disabled={!inStock}
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 h-12 px-6 sf-btn-primary font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <I.cart size={16} /> {inStock ? 'Add to cart' : 'Out of stock'}
              </button>
            </div>

            <p className="text-[11px] text-slate-400 mt-3">
              Secure checkout · GST included where applicable.
            </p>
          </div>
        </div>
      </div>

      <RelatedProducts product={p} categoryName={category?.name} />

      {/* Merchant-authored blocks from the editor's Product page */}
      <PageBlocks pageType="product" />
    </StoreChrome>
  );
}

function variationLabel(type) {
  if (type === 'color') return 'Colour';
  if (type === 'size_color') return 'Size / Colour';
  return 'Size';
}

// "You may also like" — products from the same category (falls back to
// the latest products when the product is uncategorised).
function RelatedProducts({ product, categoryName }) {
  const { slug, storeBase } = useStore();
  const relatedQ = usePublicProducts(slug, {
    category_id: product.category_id || undefined,
    limit: 5,
  });
  const related = (relatedQ.data?.data || []).filter((r) => r.id !== product.id).slice(0, 4);
  if (related.length === 0) return null;

  return (
    <div className="max-w-6xl mx-auto px-6 pb-12">
      <div className="border-t border-slate-100 pt-10">
        <h2 className="text-xl font-bold tracking-tight mb-6" style={{ letterSpacing: '-0.02em' }}>
          {categoryName ? `More in ${categoryName}` : 'You may also like'}
        </h2>
        <div className="sf-grid sf-cols-4">
          {related.map((r) => {
            const img = r.image_url || r.images?.[0];
            const onSale =
              r.sale_price != null && Number(r.sale_price) > 0 && Number(r.sale_price) < Number(r.price);
            const price = onSale ? Number(r.sale_price) : Number(r.price) || 0;
            return (
              <a key={r.id} href={`${storeBase}/product/${r.id}`} className="group block">
                <div className="aspect-square bg-slate-100 rounded-md overflow-hidden">
                  {img ? (
                    <img
                      src={img}
                      alt={r.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <I.image size={24} />
                    </div>
                  )}
                </div>
                <p className="text-sm font-semibold mt-2 truncate">{r.name}</p>
                <p className="text-xs text-slate-500 font-mono">
                  ${price.toFixed(2)}
                  {onSale && (
                    <span className="ml-1.5 text-slate-400 line-through">
                      ${Number(r.price || 0).toFixed(2)}
                    </span>
                  )}
                </p>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
