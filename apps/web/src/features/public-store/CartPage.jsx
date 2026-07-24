import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';
import { PageBlocks } from './PageBlocks';
import { AutoDiscountRow } from './AutoDiscountRow';

export function CartPage() {
  const { slug, storeBase, settings, cart, setQty, removeItem } = useStore();
  const { items, subtotal } = cart;

  const discountLines = items.map((it) => ({
    product_id: it.id,
    ...(it.variation_id ? { variation_id: it.variation_id } : {}),
    qty: it.qty,
  }));

  const threshold = Number(settings?.free_shipping_threshold) || 0;
  const gap = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, (subtotal / threshold) * 100) : 0;

  return (
    <StoreChrome>
      <div className="max-w-4xl mx-auto px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight mb-8" style={{ letterSpacing: '-0.02em' }}>
          Your cart
        </h1>

        {items.length === 0 ? (
          <div className="py-16 text-center">
            <I.cart size={28} className="text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">Your cart is empty</p>
            <a
              href={storeBase}
              className="inline-block mt-4 px-5 h-11 leading-[2.75rem] sf-btn-primary font-semibold text-sm"
            >
              Continue shopping
            </a>
          </div>
        ) : (
          <div className="sf-aside">
            <div>
              {threshold > 0 && (
                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
                  <p className="text-xs text-slate-600">
                    {gap > 0 ? (
                      <>
                        You&rsquo;re <span className="font-semibold">${gap.toFixed(2)}</span> away from free
                        shipping
                      </>
                    ) : (
                      <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                        <I.check size={12} /> You&rsquo;ve unlocked free shipping
                      </span>
                    )}
                  </p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        gap > 0 ? 'bg-slate-900' : 'bg-emerald-500',
                      )}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 border-y border-slate-100">
                {items.map((it) => (
                  <div key={it.key} className="flex items-center gap-4 py-4">
                    <a
                      href={`${storeBase}/product/${it.id}`}
                      className="w-16 h-16 rounded-md bg-slate-100 overflow-hidden shrink-0"
                    >
                      {it.image_url ? (
                        <img src={it.image_url} alt={it.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="w-full h-full flex items-center justify-center text-slate-300">
                          <I.image size={20} />
                        </span>
                      )}
                    </a>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{it.name}</p>
                      {it.variation_name && (
                        <p className="text-[11px] text-slate-500 truncate">{it.variation_name}</p>
                      )}
                      <p className="text-xs font-mono text-slate-500">${it.price.toFixed(2)}</p>
                    </div>
                    <div className="inline-flex items-center rounded-md border border-slate-200 overflow-hidden">
                      <button
                        onClick={() => setQty(it.key, it.qty - 1)}
                        className="w-8 h-8 hover:bg-slate-50 text-slate-600"
                      >
                        <I.minus size={12} className="mx-auto" />
                      </button>
                      <span className="w-9 text-center text-sm font-mono tabular-nums">{it.qty}</span>
                      <button
                        onClick={() => setQty(it.key, it.qty + 1)}
                        className="w-8 h-8 hover:bg-slate-50 text-slate-600"
                      >
                        <I.plus size={12} className="mx-auto" />
                      </button>
                    </div>
                    <p className="text-sm font-mono font-semibold w-20 text-right tabular-nums">
                      ${(it.price * it.qty).toFixed(2)}
                    </p>
                    <button
                      onClick={() => removeItem(it.key)}
                      className="w-8 h-8 rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 inline-flex items-center justify-center"
                      aria-label="Remove"
                    >
                      <I.trash size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:sticky lg:top-6 self-start rounded-xl border border-slate-200 p-5 h-fit">
              <p className="text-sm font-semibold text-slate-900 mb-3">Summary</p>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-mono font-semibold tabular-nums">${subtotal.toFixed(2)}</span>
              </div>
              <AutoDiscountRow slug={slug} lines={discountLines} className="mb-1" />
              <p className="text-[11px] text-slate-400 leading-relaxed mb-4">
                Shipping and GST are calculated at checkout.
              </p>
              <a
                href={`${storeBase}/checkout`}
                className="block text-center px-5 h-11 leading-[2.75rem] sf-btn-primary font-semibold text-sm"
              >
                Checkout
              </a>
              <a
                href={storeBase}
                className="block text-center text-xs text-slate-500 hover:text-slate-900 mt-3"
              >
                Continue shopping
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Merchant-authored blocks from the editor's Cart page */}
      <PageBlocks pageType="cart" />
    </StoreChrome>
  );
}
