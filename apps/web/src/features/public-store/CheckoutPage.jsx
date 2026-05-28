import { I } from '@/components/ui/icon';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';

// Checkout entry — intentionally a stub. The real, server-side checkout
// (cart → server-computed totals → Stripe Checkout) is EPIC 4. This page
// exists so the cart's Checkout button never dead-ends, and clearly marks
// the feature as pending.
export function CheckoutPage() {
  const { storeBase, cart } = useStore();

  return (
    <StoreChrome>
      <div className="max-w-xl mx-auto px-6 py-16 text-center">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <I.card size={20} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
          Checkout is coming soon
        </h1>
        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
          Secure payments are being wired up. Your cart
          {cart.count > 0 ? (
            <>
              {' '}
              ({cart.count} item{cart.count === 1 ? '' : 's'}, ${cart.subtotal.toFixed(2)})
            </>
          ) : null}{' '}
          is saved and will be here when checkout goes live.
        </p>
        <a
          href={`${storeBase}/cart`}
          className="inline-block mt-6 px-5 h-11 leading-[2.75rem] rounded-md border border-slate-200 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50"
        >
          Back to cart
        </a>
      </div>
    </StoreChrome>
  );
}
