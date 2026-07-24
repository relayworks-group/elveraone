import { useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';
import { usePublicOrder } from '@/lib/queries/public-store';

// Customer-facing confirmation page. Reached by Stripe's `success_url`
// redirect after a Checkout session completes. The path itself is
// `:slug/checkout/success` (set in apps/api/src/modules/order/
// checkout.service.js), with `order_id` and `session_id` in the query
// string; we re-fetch from our public order endpoint so the receipt
// reflects what the server actually persisted, not what Stripe pasted
// into the URL.
//
// IMPORTANT: this page does NOT finalise the order. The Stripe webhook
// (`checkout.session.completed`) flips `status` to `paid`, posts the
// journal, and triggers the email. This view just polls while the
// order is `pending` and shows the appropriate state once the webhook
// has run. If the webhook is slow (rare) the page stays on the
// "finalising" state until the next 2s poll catches the change.

function money(n, currency = 'AUD') {
  const v = Number(n) || 0;
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(v);
}

export function PaymentSuccessPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const orderId = params.get('order_id');
  const sessionId = params.get('session_id');
  const { slug: ctxSlug, clearCart } = useStore();
  const storeSlug = slug || ctxSlug;

  const query = usePublicOrder(storeSlug, orderId, sessionId);
  const order = query.data;

  // Clear the sessionStorage cart once we've confirmed the order
  // actually exists on the server (any non-404 response). We don't
  // wait for `status === 'paid'` because the cart shouldn't reappear
  // if the webhook is briefly slow — the order is locked in either
  // way at this point.
  const cleared = useRef(false);
  useEffect(() => {
    if (!cleared.current && order?.id) {
      clearCart?.();
      cleared.current = true;
    }
  }, [order?.id, clearCart]);

  // ─── Missing params: customer landed here without the right query
  // string (manual nav, refresh on a stale link, etc.). Don't poll. ─
  if (!orderId || !sessionId) {
    return (
      <StoreChrome>
        <ResultCard
          tone="warn"
          icon={<I.alertTri size={22} />}
          title="No order to show"
          body="This page is shown after a successful checkout. If you just completed a purchase and the page didn't load, contact support with the confirmation email you received."
        />
      </StoreChrome>
    );
  }

  // ─── Pending fetch (first load) or polling while `pending`. ─
  if (query.isLoading || (order && order.status === 'pending')) {
    return (
      <StoreChrome>
        <ResultCard
          tone="info"
          icon={
            <span className="inline-block h-5 w-5 border-2 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
          }
          title="Finalising your order…"
          body="Stripe is confirming your payment. This usually takes a few seconds — the page will update automatically."
        />
      </StoreChrome>
    );
  }

  // ─── 404 (or any error): bad order/session pair. ─
  if (query.isError || !order) {
    return (
      <StoreChrome>
        <ResultCard
          tone="warn"
          icon={<I.alertTri size={22} />}
          title="We couldn't find this order"
          body="The link may be from another browser session, or the order was cancelled. Check your email — if you received a confirmation, the order went through."
        />
      </StoreChrome>
    );
  }

  // ─── Terminal states. ─
  if (order.status === 'cancelled' || order.status === 'failed') {
    return (
      <StoreChrome>
        <ResultCard
          tone="warn"
          icon={<I.alertTri size={22} />}
          title={order.status === 'cancelled' ? 'Payment cancelled' : 'Payment failed'}
          body={
            order.status === 'cancelled'
              ? "You cancelled before payment was taken. Nothing was charged — your cart's still there if you'd like to try again."
              : "Your payment didn't go through. Nothing was charged — please try again, or contact your bank if it keeps failing."
          }
        />
      </StoreChrome>
    );
  }

  // ─── paid / refunded → receipt. ─
  return (
    <StoreChrome>
      <div className="max-w-2xl mx-auto px-6 py-12">
        <div className="flex items-start gap-4 mb-8">
          <span className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center shrink-0">
            <I.check size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
              Thanks — your order's confirmed.
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Order <span className="font-mono text-slate-900">#{order.id.slice(-8).toUpperCase()}</span>
              {' · '}
              {money(order.total, order.currency)}
              {' · '}A receipt is on its way to {order.contact_email}.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>Items</CardHeader>
          <div className="divide-y divide-slate-100">
            {order.items.map((it, i) => (
              <div key={i} className="py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{it.product_name}</p>
                  {it.product_sku ? (
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">{it.product_sku}</p>
                  ) : null}
                </div>
                <span className="text-xs font-mono text-slate-500 shrink-0">×{it.qty}</span>
                <span className="text-sm font-mono tabular-nums text-slate-900 shrink-0 w-20 text-right">
                  {money(it.line_total, order.currency)}
                </span>
              </div>
            ))}
          </div>
          <TotalsTable order={order} />
        </Card>

        {order.shipping_address ? (
          <Card className="mt-4">
            <CardHeader>Shipping to</CardHeader>
            <AddressBlock contactName={order.contact_name} address={order.shipping_address} />
          </Card>
        ) : null}

        <p className="text-xs text-slate-400 text-center mt-8 leading-relaxed">
          Questions about your order? Reply to the confirmation email or contact the store directly.
        </p>
      </div>
    </StoreChrome>
  );
}

// ── Bits ─────────────────────────────────────────────────────────

function ResultCard({ tone, icon, title, body }) {
  const toneClass =
    tone === 'warn'
      ? 'bg-amber-50 text-amber-700'
      : tone === 'info'
        ? 'bg-slate-100 text-slate-700'
        : 'bg-emerald-50 text-emerald-700';
  return (
    <div className="max-w-md mx-auto px-6 py-16 text-center">
      <span
        className={`w-12 h-12 rounded-full inline-flex items-center justify-center mx-auto mb-4 ${toneClass}`}
      >
        {icon}
      </span>
      <h1 className="text-xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
        {title}
      </h1>
      <p className="text-sm text-slate-500 mt-2 leading-relaxed">{body}</p>
    </div>
  );
}

function Card({ children, className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white px-5 py-4 ${className}`}>{children}</div>
  );
}

function CardHeader({ children }) {
  return <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">{children}</p>;
}

function TotalsTable({ order }) {
  const c = order.currency;
  return (
    <div className="border-t border-slate-100 mt-3 pt-3 space-y-1.5 text-sm">
      <Row label="Subtotal" value={money(order.subtotal, c)} />
      {Number(order.discount_amount) > 0 ? (
        <Row
          label={
            <>
              Discount
              {order.discount_code_snapshot?.code ? (
                <span className="ml-1 font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                  {order.discount_code_snapshot.code}
                </span>
              ) : null}
            </>
          }
          value={`−${money(order.discount_amount, c)}`}
          valueClass="text-emerald-600"
        />
      ) : null}
      <Row label="Shipping" value={money(order.shipping_amount, c)} />
      {Number(order.tax_amount) > 0 ? (
        <Row label="GST (included)" value={money(order.tax_amount, c)} muted />
      ) : null}
      <div className="flex justify-between items-baseline pt-2 mt-2 border-t border-slate-200 font-bold">
        <span className="text-slate-900">Total {c}</span>
        <span className="font-mono tabular-nums">{money(order.total, c)}</span>
      </div>
    </div>
  );
}

function Row({ label, value, valueClass = '', muted }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className={muted ? 'text-slate-400 text-xs' : 'text-slate-600'}>{label}</span>
      <span
        className={`font-mono tabular-nums ${muted ? 'text-slate-500 text-xs' : 'text-slate-900'} ${valueClass}`}
      >
        {value}
      </span>
    </div>
  );
}

function AddressBlock({ contactName, address }) {
  return (
    <div className="text-sm text-slate-700 leading-relaxed">
      {contactName ? (
        <>
          {contactName}
          <br />
        </>
      ) : null}
      {address.line1}
      {address.line2 ? (
        <>
          <br />
          {address.line2}
        </>
      ) : null}
      <br />
      {[address.city, address.state, address.postcode].filter(Boolean).join(' ')}
      <br />
      {address.country}
    </div>
  );
}
