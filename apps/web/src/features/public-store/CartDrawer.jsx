import { useEffect } from 'react';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useStore } from './StoreContext';
import { AutoDiscountRow } from './AutoDiscountRow';

/**
 * Slide-in cart. Opens after add-to-cart and from the nav cart icon, so
 * the customer can keep shopping without a page change. The full /cart
 * page still exists for deep links and as the checkout fallback.
 */
export function CartDrawer() {
  const { slug, storeBase, settings, cart, setQty, removeItem, drawerOpen, closeDrawer } = useStore();
  const { items, count, subtotal } = cart;

  // Escape closes; lock body scroll while open.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, closeDrawer]);

  const threshold = Number(settings?.free_shipping_threshold) || 0;
  const gap = Math.max(0, threshold - subtotal);
  const progress = threshold > 0 ? Math.min(100, (subtotal / threshold) * 100) : 0;

  return (
    <div className={cn('fixed inset-0 z-[120]', drawerOpen ? '' : 'pointer-events-none')}>
      {/* Backdrop */}
      <div
        onClick={closeDrawer}
        className={cn(
          'absolute inset-0 bg-slate-900/45 transition-opacity duration-300',
          drawerOpen ? 'opacity-100' : 'opacity-0',
        )}
      />
      {/* Panel */}
      <aside
        role="dialog"
        aria-label="Shopping cart"
        className={cn(
          'absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl flex flex-col transition-transform duration-300',
          drawerOpen ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <p className="text-sm font-bold text-slate-900">
            Your cart {count > 0 && <span className="text-slate-400 font-mono font-normal">({count})</span>}
          </p>
          <button
            onClick={closeDrawer}
            aria-label="Close cart"
            className="w-8 h-8 rounded-md hover:bg-slate-100 inline-flex items-center justify-center text-slate-500"
          >
            <I.x size={15} />
          </button>
        </div>

        {threshold > 0 && items.length > 0 && (
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/60">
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

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
            <I.cart size={28} className="text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-700">Your cart is empty</p>
            <button onClick={closeDrawer} className="mt-4 px-5 h-10 sf-btn-primary font-semibold text-sm">
              Keep shopping
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5">
              {items.map((it) => (
                <div key={it.key} className="flex items-center gap-3 py-4">
                  <a
                    href={`${storeBase}/product/${it.id}`}
                    className="w-16 h-16 rounded-md bg-slate-100 overflow-hidden shrink-0"
                  >
                    {it.image_url ? (
                      <img src={it.image_url} alt={it.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-slate-300">
                        <I.image size={18} />
                      </span>
                    )}
                  </a>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{it.name}</p>
                    {it.variation_name && (
                      <p className="text-[11px] text-slate-500 truncate">{it.variation_name}</p>
                    )}
                    <p className="text-xs font-mono text-slate-500 mt-0.5">${it.price.toFixed(2)}</p>
                    <div className="mt-1.5 inline-flex items-center rounded-md border border-slate-200 overflow-hidden">
                      <button
                        onClick={() => setQty(it.key, it.qty - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 hover:bg-slate-50 text-slate-600"
                      >
                        <I.minus size={11} className="mx-auto" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums">{it.qty}</span>
                      <button
                        onClick={() => setQty(it.key, it.qty + 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 hover:bg-slate-50 text-slate-600"
                      >
                        <I.plus size={11} className="mx-auto" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold tabular-nums">
                      ${(it.price * it.qty).toFixed(2)}
                    </p>
                    <button
                      onClick={() => removeItem(it.key)}
                      aria-label="Remove"
                      className="mt-1.5 text-[11px] text-slate-400 hover:text-rose-600 underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 px-5 py-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-mono font-semibold tabular-nums">${subtotal.toFixed(2)}</span>
              </div>
              <AutoDiscountRow
                slug={slug}
                lines={items.map((it) => ({
                  product_id: it.id,
                  ...(it.variation_id ? { variation_id: it.variation_id } : {}),
                  qty: it.qty,
                }))}
              />
              <p className="text-[11px] text-slate-400">Shipping and GST are calculated at checkout.</p>
              <a
                href={`${storeBase}/checkout`}
                className="block text-center h-11 leading-[2.75rem] sf-btn-primary font-semibold text-sm"
              >
                Checkout
              </a>
              <a
                href={`${storeBase}/cart`}
                className="block text-center text-xs text-slate-500 hover:text-slate-900"
              >
                View full cart
              </a>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
