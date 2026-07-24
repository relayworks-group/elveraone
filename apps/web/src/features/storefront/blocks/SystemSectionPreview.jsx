import { I } from '@/components/ui/icon';

/**
 * Editor-only mock of a system page's built-in content (the part the
 * merchant can't edit with blocks): the product detail layout, the
 * category grid, the cart lines, the checkout form. Rendered in the
 * page-editor preview so the merchant sees WHERE their blocks land
 * relative to it — blocks render above it on category pages and below
 * it on product/cart/checkout pages, matching the live store.
 *
 * Uses real catalogue data when available so the preview feels like the
 * merchant's store, not a wireframe.
 */
export function SystemSectionPreview({ pageType, products = [] }) {
  const body =
    pageType === 'product' ? (
      <ProductDetailMock product={products[0]} />
    ) : pageType === 'category' ? (
      <CategoryGridMock products={products} />
    ) : pageType === 'cart' ? (
      <CartMock products={products} />
    ) : pageType === 'checkout' ? (
      <CheckoutMock products={products} />
    ) : null;

  if (!body) return null;

  return (
    <section className="relative border-y border-dashed border-slate-300 bg-slate-50/40">
      <span className="absolute top-2 right-3 z-10 text-[9px] font-mono uppercase tracking-wider text-slate-400 bg-white/80 px-1.5 py-0.5 rounded">
        Built-in · not editable
      </span>
      <div className="opacity-80 pointer-events-none select-none">{body}</div>
    </section>
  );
}

function Thumb({ product, className = '' }) {
  const img = product?.image_url || product?.images?.[0];
  return (
    <div className={`bg-slate-100 overflow-hidden flex items-center justify-center ${className}`}>
      {img ? (
        <img src={img} alt="" className="w-full h-full object-cover" />
      ) : (
        <I.image size={22} className="text-slate-300" />
      )}
    </div>
  );
}

const price = (p) =>
  p?.sale_price != null && Number(p.sale_price) < Number(p.price)
    ? Number(p.sale_price)
    : Number(p?.price) || 0;

function ProductDetailMock({ product }) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-10 sf-2col">
      <Thumb product={product} className="aspect-square rounded-xl" />
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{product?.name || 'Product name'}</h2>
        <p className="text-xl font-mono font-semibold mt-2">${price(product).toFixed(2)}</p>
        <p className="text-xs text-emerald-600 mt-1.5">● In stock</p>
        <div className="flex flex-wrap gap-2 mt-5">
          {['Small', 'Medium', 'Large'].map((s, i) => (
            <span
              key={s}
              className={`px-3 h-9 rounded-md border text-xs font-medium inline-flex items-center ${
                i === 0 ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600'
              }`}
            >
              {s}
            </span>
          ))}
        </div>
        <div className="flex gap-3 mt-6">
          <span className="w-24 h-11 rounded-md border border-slate-200 inline-flex items-center justify-center text-sm font-mono shrink-0">
            − 1 +
          </span>
          <span className="flex-1 h-11 rounded-md bg-slate-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap">
            <I.cart size={14} /> Add to cart
          </span>
        </div>
      </div>
    </div>
  );
}

function CategoryGridMock({ products }) {
  const list = products.slice(0, 4);
  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <h2 className="text-2xl font-bold tracking-tight mb-6">Category name</h2>
      <div className="sf-grid sf-cols-4">
        {(list.length ? list : Array.from({ length: 4 })).map((p, i) => (
          <div key={p?.id || i}>
            <Thumb product={p} className="aspect-square rounded-md" />
            <p className="text-sm font-semibold mt-2 truncate">{p?.name || 'Product name'}</p>
            <p className="text-xs text-slate-500 font-mono">${price(p).toFixed(2)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CartMock({ products }) {
  const list = products.slice(0, 2);
  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <h2 className="text-2xl font-bold tracking-tight mb-6">Your cart</h2>
      <div className="divide-y divide-slate-100 border-y border-slate-100">
        {(list.length ? list : Array.from({ length: 2 })).map((p, i) => (
          <div key={p?.id || i} className="flex items-center gap-4 py-4">
            <Thumb product={p} className="w-14 h-14 rounded-md shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{p?.name || 'Product name'}</p>
              <p className="text-xs font-mono text-slate-500">${price(p).toFixed(2)}</p>
            </div>
            <span className="w-20 h-8 rounded-md border border-slate-200 inline-flex items-center justify-center text-xs font-mono">
              − 1 +
            </span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <span className="px-6 h-10 rounded-md bg-slate-900 text-white text-sm font-semibold inline-flex items-center">
          Checkout
        </span>
      </div>
    </div>
  );
}

function CheckoutMock({ products }) {
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 sf-aside">
      <div className="space-y-4">
        {['Contact', 'Shipping address', 'Payment method'].map((title) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold mb-3">{title}</p>
            <div className="space-y-2">
              <div className="h-9 rounded-md bg-slate-100" />
              <div className="h-9 rounded-md bg-slate-100 w-2/3" />
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 h-fit">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-3">Order summary</p>
        {products.slice(0, 2).map((p) => (
          <div key={p.id} className="flex items-center gap-2 py-2">
            <Thumb product={p} className="w-9 h-9 rounded-md shrink-0" />
            <p className="text-xs truncate flex-1">{p.name}</p>
            <p className="text-xs font-mono">${price(p).toFixed(2)}</p>
          </div>
        ))}
        <div className="mt-3 h-10 rounded-md bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-1.5">
          <I.lock size={13} /> Pay securely
        </div>
      </div>
    </div>
  );
}
