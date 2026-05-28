import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { usePublicProduct } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';

export function ProductDetailPage() {
  const { productSlug } = useParams();
  const { slug, storeBase, addItem } = useStore();
  const productQ = usePublicProduct(slug, productSlug);
  const [activeImage, setActiveImage] = useState(0);

  if (productQ.isLoading) {
    return (
      <StoreChrome>
        <div className="min-h-[50vh] flex items-center justify-center text-slate-300">
          <I.loader size={24} className="animate-spin" />
        </div>
      </StoreChrome>
    );
  }

  if (productQ.isError || !productQ.data) {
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

  const p = productQ.data;
  const gallery = [p.image_url, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean);
  const hasImages = gallery.length > 0;
  const onSale = p.sale_price != null && Number(p.sale_price) < Number(p.price);
  const displayPrice = onSale ? Number(p.sale_price) : Number(p.price) || 0;
  const inStock = p.in_stock !== false;

  return (
    <StoreChrome>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <nav className="text-xs text-slate-500 mb-6 flex items-center gap-1.5">
          <a href={storeBase} className="hover:text-slate-900">
            Home
          </a>
          <I.chevRight size={11} className="text-slate-300" />
          <span className="text-slate-700">{p.name}</span>
        </nav>

        <div className="grid md:grid-cols-2 gap-10">
          <div>
            <div className="aspect-square bg-slate-100 rounded-xl overflow-hidden">
              {hasImages ? (
                <img src={gallery[activeImage]} alt={p.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <I.image size={48} />
                </div>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-2 mt-3">
                {gallery.map((src, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-16 h-16 rounded-md overflow-hidden border-2 ${
                      i === activeImage ? 'border-slate-900' : 'border-transparent'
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
                  ${Number(p.price).toFixed(2)}
                </span>
              )}
              {onSale && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                  Sale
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

            {p.description && (
              <p className="text-base text-slate-600 leading-relaxed mt-5 whitespace-pre-wrap">
                {p.description}
              </p>
            )}

            <button
              disabled={!inStock}
              onClick={() => {
                addItem(p, 1);
                toast.success('Added to cart');
              }}
              className="mt-7 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-md bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <I.cart size={16} /> {inStock ? 'Add to cart' : 'Out of stock'}
            </button>

            <p className="text-[11px] text-slate-400 mt-3">
              Secure checkout · GST included where applicable.
            </p>
          </div>
        </div>
      </div>
    </StoreChrome>
  );
}
