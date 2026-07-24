import { z } from 'zod';

const Ulid = z.string().trim().min(1).max(26);

const CheckoutLineSchema = z.object({
  product_id: Ulid,
  // Which size/colour was picked. Server-side checkout resolves the
  // variation's own price + stock; omitted/null = the base product.
  variation_id: Ulid.optional().nullable(),
  qty: z.coerce.number().int().min(1).max(999),
});

// ISO-3166 alpha-2 country code. Uppercased before zone matching.
const CountryCode = z
  .string()
  .trim()
  .length(2)
  .transform((s) => s.toUpperCase());

const ShippingAddressSchema = z
  .object({
    line1: z.string().trim().min(1).max(255),
    line2: z.string().trim().max(255).optional().nullable(),
    city: z.string().trim().min(1).max(120),
    state: z.string().trim().max(120).optional().nullable(),
    postcode: z.string().trim().min(1).max(20),
    country: CountryCode,
  })
  .strict();

const ContactSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(255),
    name: z.string().trim().max(255).optional().nullable(),
    phone: z.string().trim().max(64).optional().nullable(),
  })
  .strict();

// Discount code is optional; when present we re-validate server-side
// (same path as the standalone validate endpoint). An invalid code
// rejects the whole request rather than silently dropping — surprising
// the customer with a different total than what they saw on the cart.
const DiscountCodeString = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

export const CreateCheckoutSessionSchema = z
  .object({
    lines: z.array(CheckoutLineSchema).min(1).max(200),
    contact: ContactSchema,
    shipping_address: ShippingAddressSchema,
    discount_code: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      DiscountCodeString.optional().nullable(),
    ),
    channel: z.enum(['storefront', 'pos', 'wholesale']).optional().default('storefront'),
    marketing_opt_in: z.coerce.boolean().optional().default(false),
  })
  .strict();

// Reasons the API returns 422 with at checkout-session time. Mostly
// mirrors the discount-validate enum but adds checkout-specific
// failures (out_of_stock, unsupported_country, empty_cart).
export const CheckoutFailureReasonEnum = z.enum([
  'empty_cart',
  'product_unavailable',
  'out_of_stock',
  'unsupported_country',
  'discount_invalid',
  'stripe_failed',
  // Store hasn't completed Stripe Connect onboarding (ADR 0001).
  'payments_not_enabled',
]);

// Fallback verify endpoint — body for POST /v1/public/checkout/verify.
// The session_id is Stripe's high-entropy `cs_*` identifier and acts
// as the bearer credential. Cap the length to a Stripe-realistic
// upper bound so a malformed input fails fast at the parse layer.
export const VerifyCheckoutSchema = z
  .object({
    session_id: z
      .string()
      .trim()
      .min(8)
      .max(255)
      .regex(/^cs_[A-Za-z0-9_]+$/, 'Not a Stripe checkout session id'),
  })
  .strict();
