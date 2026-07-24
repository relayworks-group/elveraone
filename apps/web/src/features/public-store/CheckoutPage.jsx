import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateCheckoutSessionSchema } from '@elvera/shared';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';
import { PageBlocks } from './PageBlocks';
import {
  useCreateCheckoutSession,
  useValidateDiscountCode,
  useAutoDiscount,
} from '@/lib/queries/public-store';

// Customer-facing checkout form. Collects contact + shipping +
// optional discount + payment method, POSTs to the server
// checkout-session endpoint, then redirects to Stripe Checkout.
//
// Acceptance criterion — money math is server-side. The form NEVER
// sends prices, taxes, shipping or totals to the API. The schema
// itself (CreateCheckoutSessionSchema in @elvera/shared) accepts only
// product_id + qty per line — so even an attacker who tampered with
// the form payload couldn't smuggle a fake total in.
//
// What the page DOES show client-side:
//   - Cart subtotal from sessionStorage, labelled as "Subtotal".
//   - Discount amount from the /validate endpoint (server-computed)
//     once the customer applies a code.
//   - Shipping + GST: "calculated at checkout" until Stripe shows
//     them on the hosted page.
//
// Server values are the only "totals" the customer sees committed
// to: Stripe presents them on its own page in the very next step,
// and the Payment Success page re-fetches the final Order.

function money(n, currency = 'AUD') {
  const v = Number(n) || 0;
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(v);
}

const COUNTRIES = [
  { code: 'AU', label: 'Australia' },
  { code: 'NZ', label: 'New Zealand' },
];

const PAYMENT_METHODS = [
  {
    id: 'card',
    label: 'Card · Apple Pay · Google Pay',
    sub: "Secure checkout by Stripe. You'll be redirected to enter your card.",
    icon: 'card',
    available: true,
  },
];

export function CheckoutPage() {
  const { slug, storeBase, cart, settings } = useStore();
  const currency = 'AUD';

  const idempotencyKeyRef = useRef(null);
  if (!idempotencyKeyRef.current) {
    idempotencyKeyRef.current = (
      globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    ).replace(/[^A-Za-z0-9_-]/g, '');
  }

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(CreateCheckoutSessionSchema),
    defaultValues: {
      lines: [], // populated from cart on submit
      contact: { email: '', name: '', phone: '' },
      shipping_address: {
        line1: '',
        line2: '',
        city: '',
        state: '',
        postcode: '',
        country: 'AU',
      },
      discount_code: '',
      channel: 'storefront',
      marketing_opt_in: false,
    },
  });

  // ── Discount validation ──
  const validateDiscount = useValidateDiscountCode(slug);
  const [discountResult, setDiscountResult] = useState(null); // { valid: true, ... } | { valid: false, reason } | null

  const lines = useMemo(
    () =>
      cart.items.map((it) => ({
        product_id: it.id,
        ...(it.variation_id ? { variation_id: it.variation_id } : {}),
        qty: it.qty,
      })),
    [cart.items],
  );

  useEffect(() => {
    setValue('lines', lines, { shouldValidate: false });
  }, [lines, setValue]);

  const email = watch('contact.email');
  const discountCode = watch('discount_code');

  // Automatic (no-code) discount preview — must be called unconditionally
  // (before any early return) to satisfy the rules of hooks.
  const autoDiscountQ = useAutoDiscount(slug, lines, email);

  // Reset the result whenever the inputs change so the badge always
  // reflects the latest applied code.
  useEffect(() => {
    setDiscountResult(null);
  }, [discountCode, lines.length, email]);

  const applyDiscount = async () => {
    const code = String(discountCode || '')
      .trim()
      .toUpperCase();
    if (!code) return;
    if (lines.length === 0) return;
    try {
      const res = await validateDiscount.mutateAsync({
        code,
        lines,
        customer_email: email || undefined,
      });
      setDiscountResult(res);
    } catch (err) {
      setDiscountResult({ valid: false, reason: err?.code || 'unknown' });
    }
  };

  // ── Submit ──
  const createSession = useCreateCheckoutSession(slug);
  const [submitError, setSubmitError] = useState(null);

  const onSubmit = handleSubmit(async (vals) => {
    setSubmitError(null);
    try {
      const res = await createSession.mutateAsync({
        idempotencyKey: idempotencyKeyRef.current,
        // Server resolves prices server-side; we only send product_id + qty.
        lines,
        contact: {
          email: vals.contact.email,
          name: vals.contact.name || undefined,
          phone: vals.contact.phone || undefined,
        },
        shipping_address: {
          line1: vals.shipping_address.line1,
          line2: vals.shipping_address.line2 || undefined,
          city: vals.shipping_address.city,
          state: vals.shipping_address.state || undefined,
          postcode: vals.shipping_address.postcode,
          country: vals.shipping_address.country,
        },
        discount_code: discountResult?.valid ? String(discountCode).trim().toUpperCase() : undefined,
        channel: 'storefront',
        marketing_opt_in: !!vals.marketing_opt_in,
      });
      if (res?.url) {
        window.location.assign(res.url);
        return;
      }
      setSubmitError("Couldn't open checkout — please try again.");
    } catch (err) {
      setSubmitError(humaniseCheckoutError(err) || err?.message || 'Something went wrong. Please try again.');
    }
  });

  // ── Empty-cart guard ──
  if (cart.items.length === 0) {
    return (
      <StoreChrome>
        <div className="max-w-md mx-auto px-6 py-16 text-center">
          <I.cart size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Your cart is empty</p>
          <a
            href={`${storeBase}/`}
            className="inline-block mt-4 px-5 h-11 leading-[2.75rem] sf-btn-primary font-semibold text-sm"
          >
            Continue shopping
          </a>
        </div>
      </StoreChrome>
    );
  }

  // ── Display-only totals ──
  // Subtotal: sum of cart line items. Display-only — the server
  // re-prices on submit using current product prices.
  const subtotal = cart.subtotal;
  // A manual code takes precedence over an auto discount (same as checkout),
  // so only show auto when no valid code.
  const autoDiscount = !discountResult?.valid ? autoDiscountQ.data : null;
  const autoDiscountAmount = autoDiscount ? Number(autoDiscount.discount_amount) || 0 : 0;
  const autoGift = autoDiscount?.gift_lines?.length ? autoDiscount : null;

  const previewDiscount = discountResult?.valid ? Number(discountResult.discount_amount) : autoDiscountAmount;
  const previewSubtotalAfterDiscount = Math.max(0, subtotal - previewDiscount);
  const discountLabel = discountResult?.valid
    ? discountResult.discount?.code
    : autoDiscount?.code || 'Automatic';

  return (
    <StoreChrome>
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-bold tracking-tight mb-1" style={{ letterSpacing: '-0.02em' }}>
          Checkout
        </h1>
        <p className="text-sm text-slate-500 mb-8">
          Secure payment by Stripe. Shipping and GST are calculated on the next page.
        </p>

        <form className="sf-aside" onSubmit={onSubmit}>
          {/* ── Form ── */}
          <div className="space-y-6 min-w-0">
            <Section icon={I.user} title="Contact">
              <Field label="Email" required error={errors.contact?.email?.message}>
                <Input
                  type="email"
                  autoComplete="email"
                  {...register('contact.email')}
                  placeholder="you@example.com"
                />
              </Field>
              <div className="sf-fields-2">
                <Field label="Full name" error={errors.contact?.name?.message}>
                  <Input autoComplete="name" {...register('contact.name')} placeholder="Jane Doe" />
                </Field>
                <Field label="Phone" hint="Optional" error={errors.contact?.phone?.message}>
                  <Input type="tel" autoComplete="tel" {...register('contact.phone')} />
                </Field>
              </div>
              <label className="mt-3 flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900"
                  {...register('marketing_opt_in')}
                />
                <span className="text-xs text-slate-600 leading-relaxed">
                  Keep me posted by email &amp; SMS about news, offers and new products. You can unsubscribe
                  at any time.
                </span>
              </label>
            </Section>

            <Section icon={I.truck} title="Shipping address">
              <Field label="Address" required error={errors.shipping_address?.line1?.message}>
                <Input
                  autoComplete="address-line1"
                  {...register('shipping_address.line1')}
                  placeholder="123 George St"
                />
              </Field>
              <Field
                label="Apartment, suite, etc."
                hint="Optional"
                error={errors.shipping_address?.line2?.message}
              >
                <Input autoComplete="address-line2" {...register('shipping_address.line2')} />
              </Field>
              <div className="sf-fields-2">
                <Field label="City" required error={errors.shipping_address?.city?.message}>
                  <Input
                    autoComplete="address-level2"
                    {...register('shipping_address.city')}
                    placeholder="Sydney"
                  />
                </Field>
                <Field label="State" hint="Optional" error={errors.shipping_address?.state?.message}>
                  <Input
                    autoComplete="address-level1"
                    {...register('shipping_address.state')}
                    placeholder="NSW"
                  />
                </Field>
              </div>
              <div className="sf-fields-2">
                <Field label="Postcode" required error={errors.shipping_address?.postcode?.message}>
                  <Input
                    autoComplete="postal-code"
                    {...register('shipping_address.postcode')}
                    placeholder="2000"
                  />
                </Field>
                <Field label="Country" required error={errors.shipping_address?.country?.message}>
                  <Controller
                    control={control}
                    name="shipping_address.country"
                    render={({ field }) => (
                      <select
                        {...field}
                        className="w-full h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    )}
                  />
                </Field>
              </div>
            </Section>

            <Section icon={I.tag} title="Discount code">
              <div className="flex items-stretch gap-2">
                <Input
                  {...register('discount_code')}
                  placeholder="WELCOME10"
                  className="font-mono"
                  onChange={(e) => {
                    setValue('discount_code', e.target.value.toUpperCase().replace(/\s+/g, ''), {
                      shouldDirty: true,
                    });
                  }}
                />
                <button
                  type="button"
                  onClick={applyDiscount}
                  disabled={!discountCode || validateDiscount.isPending}
                  className="h-11 px-4 rounded-md border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {validateDiscount.isPending ? 'Checking…' : 'Apply'}
                </button>
              </div>
              {discountResult?.valid ? (
                <p className="mt-2 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-md inline-flex items-center gap-1.5">
                  <I.check size={12} />
                  {discountResult.discount?.code} applied · −{money(discountResult.discount_amount, currency)}
                </p>
              ) : discountResult && !discountResult.valid ? (
                <p className="mt-2 text-xs text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-md inline-flex items-center gap-1.5">
                  <I.alertTri size={12} />
                  {humaniseDiscountReason(discountResult.reason)}
                </p>
              ) : null}
            </Section>

            <Section icon={I.card} title="Payment method">
              <div className="space-y-2">
                {PAYMENT_METHODS.map((m) => {
                  const Ic = I[m.icon] || I.card;
                  return (
                    <label
                      key={m.id}
                      className={cn(
                        'flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors',
                        m.available
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 text-slate-400 cursor-not-allowed',
                      )}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        defaultChecked={m.available}
                        disabled={!m.available}
                        className="mt-1"
                      />
                      <span className="w-9 h-9 rounded-md bg-white border border-slate-200 inline-flex items-center justify-center shrink-0">
                        <Ic size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-sm font-medium text-slate-900 block">{m.label}</span>
                        <span className="text-xs text-slate-500 leading-relaxed">{m.sub}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </Section>

            {submitError ? (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
                <I.alertTri size={15} className="mt-0.5 shrink-0" />
                <span>{submitError}</span>
              </div>
            ) : null}
          </div>

          {/* ── Order summary (sticky on desktop) ── */}
          <aside>
            <div className="lg:sticky lg:top-6 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">Order summary</p>
              <div className="divide-y divide-slate-100">
                {cart.items.map((it) => (
                  <div key={it.key} className="py-3 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-md bg-slate-100 overflow-hidden shrink-0">
                      {it.image_url ? (
                        <img src={it.image_url} alt={it.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <I.image size={16} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{it.name}</p>
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {it.variation_name ? `${it.variation_name} · ` : ''}×{it.qty}
                      </p>
                    </div>
                    <span className="text-sm font-mono tabular-nums text-slate-900 shrink-0">
                      {money(it.price * it.qty, currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-1.5 text-sm">
                <Row label="Subtotal" value={money(subtotal, currency)} />
                {previewDiscount > 0 ? (
                  <Row
                    label={
                      <>
                        Discount{' '}
                        <span className="ml-1 font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                          {discountLabel}
                        </span>
                        {!discountResult?.valid && (
                          <span className="ml-1 text-[10px] text-emerald-600">auto</span>
                        )}
                      </>
                    }
                    value={`−${money(previewDiscount, currency)}`}
                    valueClass="text-emerald-600"
                  />
                ) : null}
                {autoGift ? (
                  <p className="text-[11px] text-emerald-600 flex items-center gap-1">
                    <I.gift size={12} /> Free gift added{autoGift.name ? ` · ${autoGift.name}` : ''}
                  </p>
                ) : null}
                <Row
                  label="Shipping"
                  value={<span className="text-slate-400 text-xs">calculated at checkout</span>}
                />
                {settings?.gst_registered ? (
                  <Row label="GST" value={<span className="text-slate-400 text-xs">included</span>} />
                ) : null}
                <div className="flex justify-between items-baseline pt-2 mt-2 border-t border-slate-200">
                  <span className="font-semibold text-slate-900">Estimated total</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {money(previewSubtotalAfterDiscount, currency)}+
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Final amount with shipping &amp; GST is calculated on the Stripe page in the next step.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || createSession.isPending}
                className="w-full h-12 sf-btn-primary font-semibold text-sm disabled:opacity-60 disabled:cursor-wait inline-flex items-center justify-center gap-2"
              >
                {isSubmitting || createSession.isPending ? (
                  <>
                    <span className="inline-block h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Opening Stripe…
                  </>
                ) : (
                  <>
                    <I.lock size={14} />
                    Pay securely
                  </>
                )}
              </button>
              <a
                href={`${storeBase}/cart`}
                className="block text-center text-xs text-slate-500 hover:text-slate-900"
              >
                Back to cart
              </a>
            </div>
          </aside>
        </form>
      </div>

      {/* Merchant-authored blocks from the editor's Checkout page (trust
          badges, FAQs, returns policy, …) */}
      <PageBlocks pageType="checkout" />
    </StoreChrome>
  );
}

// ── UI primitives (local) ─────────────────────────────────────────

function Section({ icon: Ic, title, children }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2 mb-3">
        <Ic size={15} className="text-slate-500" />
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, hint, required, error, children }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1.5">
        {label}
        {required ? <span className="text-rose-500 ml-0.5">*</span> : null}
        {hint ? <span className="text-slate-400 font-normal ml-1.5">{hint}</span> : null}
      </label>
      {children}
      {error ? <p className="mt-1 text-[11px] text-rose-600">{error}</p> : null}
    </div>
  );
}

// forwardRef so react-hook-form's `register()` ref reaches the real
// <input>. Without it the ref is dropped and RHF can't read values the
// browser autofills (which don't fire React onChange) — the form then
// reports every field "Required" despite being visibly filled.
const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      {...props}
      className={cn(
        'w-full h-11 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10',
        className,
      )}
    />
  );
});

function Row({ label, value, valueClass = '' }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className="text-slate-600">{label}</span>
      <span className={cn('font-mono tabular-nums text-slate-900', valueClass)}>{value}</span>
    </div>
  );
}

// ── Error humanisation ────────────────────────────────────────────

function humaniseDiscountReason(reason) {
  switch (reason) {
    case 'not_found':
      return "That code doesn't exist.";
    case 'inactive':
      return "That code isn't active right now.";
    case 'not_started':
      return "That code isn't valid yet.";
    case 'expired':
      return 'That code has expired.';
    case 'exhausted':
      return 'That code has been fully redeemed.';
    case 'channel_not_allowed':
      return "That code isn't available on the online store.";
    case 'customer_not_eligible':
      return "That code isn't available for your account.";
    case 'minimum_not_met':
      return "Your cart doesn't meet the minimum spend for that code.";
    case 'no_eligible_lines':
      return 'That code doesn’t apply to any items in your cart.';
    default:
      return "Couldn't apply that code. Try another or remove it.";
  }
}

function humaniseCheckoutError(err) {
  const reason = err?.details?.reason;
  switch (reason) {
    case 'out_of_stock':
      return 'One of your items just sold out. Refresh your cart and try again.';
    case 'product_unavailable':
      return 'A product in your cart is no longer available.';
    case 'unsupported_country':
      return "We don't ship to that country yet.";
    case 'discount_invalid':
      return 'Your discount code is no longer valid — please remove it and try again.';
    case 'stripe_failed':
      return "We couldn't reach the payment provider. Your order's saved — please try again in a moment.";
    default:
      return null;
  }
}
