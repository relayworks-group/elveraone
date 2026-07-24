import { z } from 'zod';

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Bool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => (typeof v === 'string' ? v === 'true' : v));

// `code` characters: letters, digits, dashes, underscores. We uppercase
// server-side so `save20` and `SAVE20` collide on the workspace-scoped
// unique index.
const DiscountCodeString = z
  .string()
  .trim()
  .min(2, 'Code must be at least 2 characters')
  .max(64, 'Code must be 64 characters or less')
  .regex(/^[A-Za-z0-9_-]+$/, 'Use letters, digits, dashes or underscores only');

const DiscountTypeSchema = z.enum(['percentage', 'fixed', 'free_shipping', 'bogo', 'free_gift']);

// 'all'      → applies to every line
// 'product'  → only the line items whose product is in scope_product_ids
// 'category' → only items in any of scope_category_ids
// 'tag'      → only items carrying any of scope_tags (case-insensitive)
const AppliesToSchema = z.enum(['all', 'category', 'product', 'tag']);

const Ulid = z.string().trim().min(1).max(26);
const TagString = z.string().trim().min(1).max(48);

// Scope target lists — only the one matching `applies_to` is meaningful at
// apply-time. They're allowed alongside (and saved through) regardless of
// scope so a user flipping between scopes doesn't lose their selections.
const ScopeProductIds = z.array(Ulid).max(200).nullable().optional();
const ScopeCategoryIds = z.array(Ulid).max(60).nullable().optional();
const ScopeTags = z.array(TagString).max(40).nullable().optional();

// Free-gift config. Only meaningful when type='free_gift'. Capped at 20 so
// the merchant can offer "spend $X, get one of these 5" without unbounded
// fan-out. Quantity is per redemption (1 of the chosen gift, by default).
const GiftProductIds = z.array(Ulid).max(20).nullable().optional();
const GiftQuantity = z.coerce.number().int().min(1).max(99).optional().default(1);

// Manual eligibility allowlist — plain email addresses (v1; widens to
// objects once the CRM Customer entity exists). Normalised to lowercase so
// matching is case-insensitive and de-duped at apply-time.
const EmailString = z.string().trim().toLowerCase().email('Enter a valid email address').max(255);
const EligibleCustomerEmails = z.array(EmailString).max(500).nullable().optional();

// Combinability:
//   'none'   → never stacks
//   'all'    → stacks with any other code whose combine_mode is not 'none'
//   'except' → stacks with anyone EXCEPT the codes in excluded_code_ids
const CombineModeSchema = z.enum(['none', 'all', 'except']);
const ExcludedCodeIds = z.array(Ulid).max(50).nullable().optional();

// Trigger:
//   'manual'    → customer must enter the code at checkout (default)
//   'automatic' → checkout auto-applies when conditions are met; hidden
//                 from the "enter code" box on the public storefront
const TriggerSchema = z.enum(['manual', 'automatic']);

// Per-customer usage cap:
//   'unlimited'         → no cap (default)
//   'once_per_customer' → 1 redemption per customer, ever
//   'once_per_n_days'   → 1 redemption per rolling N-day window
//   'once_per_n_orders' → 1 redemption per N most-recent orders
const PerCustomerRuleSchema = z.enum([
  'unlimited',
  'once_per_customer',
  'once_per_n_days',
  'once_per_n_orders',
]);
// Window-value fields are only meaningful when their matching rule is
// selected. An empty form input (`''`) must NOT trigger "must be ≥ 1" on
// every save when the user picked Unlimited — so map empty/null → null
// before zod coerces. The cross-field `perCustomerRuleOk` still enforces
// a positive value when its rule IS selected.
const PerCustomerWindowDays = z
  .preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().min(1).max(3650).nullable())
  .optional();
const PerCustomerWindowOrders = z
  .preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().min(1).max(1000).nullable())
  .optional();

const ChannelsSchema = z
  .object({
    storefront: z.boolean().optional(),
    pos: z.boolean().optional(),
    wholesale: z.boolean().optional(),
  })
  .nullable()
  .optional();

// Cross-field rule: when applies_to picks a non-'all' scope, the matching
// target list must be non-empty. Otherwise the discount would silently
// apply to nothing.
function scopeIsConsistent(d) {
  if (!d.applies_to || d.applies_to === 'all') return true;
  if (d.applies_to === 'product') return Array.isArray(d.scope_product_ids) && d.scope_product_ids.length > 0;
  if (d.applies_to === 'category')
    return Array.isArray(d.scope_category_ids) && d.scope_category_ids.length > 0;
  if (d.applies_to === 'tag') return Array.isArray(d.scope_tags) && d.scope_tags.length > 0;
  return true;
}
const scopeIssue = {
  message: 'Pick at least one target for the selected scope',
  path: ['applies_to'],
};

// percentage → 0 < value <= 100; fixed → > 0; free_shipping / bogo /
// free_gift → no constraint on value (they ignore it).
const valueValid = (data) => {
  if (data.type === 'percentage') return data.value > 0 && data.value <= 100;
  if (data.type === 'fixed') return data.value > 0;
  return true;
};
const valueValidIssue = {
  message: 'For percentage discounts value must be between 0 and 100',
  path: ['value'],
};

// type='free_gift' requires at least one gift product chosen — otherwise
// the discount can never deliver a gift.
function freeGiftConfigOk(d) {
  if (d.type !== 'free_gift') return true;
  return Array.isArray(d.gift_product_ids) && d.gift_product_ids.length > 0;
}
const freeGiftIssue = {
  message: 'Pick at least one gift product',
  path: ['gift_product_ids'],
};

// combine_mode='except' must list at least one excluded code — otherwise
// 'except' is functionally identical to 'all', and is almost certainly a
// misconfiguration.
function combineModeConfigOk(d) {
  if (d.combine_mode !== 'except') return true;
  return Array.isArray(d.excluded_code_ids) && d.excluded_code_ids.length > 0;
}
const combineModeIssue = {
  message: 'Pick at least one code to exclude',
  path: ['excluded_code_ids'],
};

// once_per_n_days requires a positive window_days; once_per_n_orders
// requires a positive window_orders. Without them the rule degenerates.
function perCustomerRuleOk(d) {
  if (d.per_customer_rule === 'once_per_n_days') {
    return Number.isInteger(d.per_customer_window_days) && d.per_customer_window_days > 0;
  }
  if (d.per_customer_rule === 'once_per_n_orders') {
    return Number.isInteger(d.per_customer_window_orders) && d.per_customer_window_orders > 0;
  }
  return true;
}
const perCustomerIssue = {
  message: 'Enter the window value for the selected per-customer rule',
  path: ['per_customer_rule'],
};

export const DiscountCodeCreateSchema = z
  .object({
    code: DiscountCodeString,
    name: z.string().trim().max(255).optional().nullable(),
    type: DiscountTypeSchema,
    value: Money.optional().default(0),
    minimum_order: Money.optional().default(0),
    // Same empty-string handling as the per-customer window fields: an
    // unset input must validate, not coerce to 0 and fail `.positive()`.
    usage_limit: z
      .preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().positive().nullable())
      .optional(),
    start_date: z
      .preprocess((v) => (v === '' || v == null ? null : v), z.coerce.date().nullable())
      .optional(),
    expiry_date: z
      .preprocess((v) => (v === '' || v == null ? null : v), z.coerce.date().nullable())
      .optional(),
    is_active: z.boolean().optional().default(true),
    description: z.string().trim().max(255).optional().nullable(),
    customer_segment: z.string().trim().max(64).optional().nullable(),
    applies_to: AppliesToSchema.optional().default('all'),
    scope_product_ids: ScopeProductIds,
    scope_category_ids: ScopeCategoryIds,
    scope_tags: ScopeTags,
    gift_product_ids: GiftProductIds,
    gift_quantity: GiftQuantity,
    eligible_customer_emails: EligibleCustomerEmails,
    combinable: z.boolean().optional().default(false),
    combine_mode: CombineModeSchema.optional().default('none'),
    excluded_code_ids: ExcludedCodeIds,
    trigger: TriggerSchema.optional().default('manual'),
    per_customer_rule: PerCustomerRuleSchema.optional().default('unlimited'),
    per_customer_window_days: PerCustomerWindowDays,
    per_customer_window_orders: PerCustomerWindowOrders,
    channels: ChannelsSchema,
  })
  .refine(valueValid, valueValidIssue)
  .refine(scopeIsConsistent, scopeIssue)
  .refine(freeGiftConfigOk, freeGiftIssue)
  .refine(combineModeConfigOk, combineModeIssue)
  .refine(perCustomerRuleOk, perCustomerIssue);

// Update lets every field be optional. `partial()` can't sit on a refined
// schema directly, so unwrap the inner ZodObject through every refinement
// layer (Create has five: value, scope, free-gift, combine-mode,
// per-customer).
export const DiscountCodeUpdateSchema =
  DiscountCodeCreateSchema._def.schema._def.schema._def.schema._def.schema._def.schema
    .partial()
    .refine(
      (d) => {
        if (d.type == null || d.value == null) return true;
        if (d.type === 'percentage') return d.value > 0 && d.value <= 100;
        if (d.type === 'fixed') return d.value > 0;
        return true;
      },
      {
        message: 'For percentage discounts value must be between 0 and 100',
        path: ['value'],
      },
    )
    .refine((d) => (d.applies_to == null ? true : scopeIsConsistent(d)), scopeIssue)
    .refine((d) => (d.type == null ? true : freeGiftConfigOk(d)), freeGiftIssue)
    .refine((d) => (d.combine_mode == null ? true : combineModeConfigOk(d)), combineModeIssue)
    .refine((d) => (d.per_customer_rule == null ? true : perCustomerRuleOk(d)), perCustomerIssue);

export const DiscountCodeQuerySchema = z.object({
  q: z.string().trim().min(1).max(64).optional(),
  is_active: Bool.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Public validation payload. Client sends product ids + quantities only —
// the server resolves unit prices and scope eligibility from trusted state.
// `customer_email` is optional; when present, manual eligibility and
// per-customer rules can be evaluated. The endpoint NEVER increments
// `times_used` — that happens in the checkout/finalisation path.
export const DiscountValidateLineSchema = z.object({
  product_id: Ulid,
  variation_id: Ulid.optional().nullable(),
  qty: z.coerce.number().int().min(1).max(999),
});

export const DiscountValidateRequestSchema = z.object({
  code: DiscountCodeString,
  lines: z.array(DiscountValidateLineSchema).min(1).max(200),
  customer_email: EmailString.optional().nullable(),
  channel: z.enum(['storefront', 'pos', 'wholesale']).optional().default('storefront'),
});

// Same as validate but without a code — previews the best automatic discount
// for a cart so the storefront can show it before checkout.
export const AutoDiscountRequestSchema = z.object({
  lines: z.array(DiscountValidateLineSchema).min(1).max(200),
  customer_email: EmailString.optional().nullable(),
  channel: z.enum(['storefront', 'pos', 'wholesale']).optional().default('storefront'),
});

// Typed reasons. Order roughly matches the gating order in the service —
// the most-specific reason wins (e.g. `inactive` before `expired`).
export const DiscountValidateReasonEnum = z.enum([
  'not_found',
  'inactive',
  'not_started',
  'expired',
  'exhausted',
  'channel_not_allowed',
  'customer_not_eligible',
  'minimum_not_met',
  'no_eligible_lines',
]);

export const DiscountTypeEnum = DiscountTypeSchema;
export const AppliesToEnum = AppliesToSchema;
export const CombineModeEnum = CombineModeSchema;
export const TriggerEnum = TriggerSchema;
export const PerCustomerRuleEnum = PerCustomerRuleSchema;

/**
 * Is this customer still within the discount's per-customer usage cap?
 *
 *   customerRedemptions: Array of this customer's PAID redemptions of
 *                        THIS discount, each `{ redeemed_at, order_id? }`.
 *                        Caller is responsible for the query — typically
 *                        a join of discount_redemptions × orders filtered
 *                        to status='paid' + this customer + this code.
 *   customerOrders:      For 'once_per_n_orders' only — the customer's
 *                        last N paid orders (oldest to newest), each
 *                        `{ id }`. Caller queries the slice.
 *   now:                 Override for tests; defaults to wall-clock now.
 *
 * Rules:
 *   unlimited           → always true
 *   once_per_customer   → redemptions.length === 0
 *   once_per_n_days     → no redemption within the trailing N-day window
 *   once_per_n_orders   → no redemption associated with any of the
 *                         customer's last N orders
 *
 * Race-safety: this is a pre-flight check used at validate-time. The
 * finalisation path (checkout webhook) must re-run the same check inside
 * the order-transaction to avoid a TOCTOU between two concurrent
 * checkouts by the same customer.
 */
export function isCustomerWithinPerCustomerLimit(
  discount,
  { customerRedemptions = [], customerOrders = [], now = new Date() } = {},
) {
  if (!discount) return false;
  const rule = discount.per_customer_rule || 'unlimited';
  const redemptions = Array.isArray(customerRedemptions) ? customerRedemptions : [];

  if (rule === 'unlimited') return true;
  if (rule === 'once_per_customer') return redemptions.length === 0;

  if (rule === 'once_per_n_days') {
    const days = Number(discount.per_customer_window_days);
    if (!Number.isFinite(days) || days <= 0) return true; // misconfigured → permissive
    const windowMs = days * 86_400_000;
    const cutoff = now.getTime() - windowMs;
    return !redemptions.some((r) => new Date(r.redeemed_at).getTime() > cutoff);
  }

  if (rule === 'once_per_n_orders') {
    const n = Number(discount.per_customer_window_orders);
    if (!Number.isFinite(n) || n <= 0) return true;
    const lastIds = (Array.isArray(customerOrders) ? customerOrders : []).slice(-n).map((o) => o.id);
    return !redemptions.some((r) => r.order_id && lastIds.includes(r.order_id));
  }

  return true;
}

/**
 * Can these two discounts be applied to the same cart? Symmetric: returns
 * true only if BOTH sides permit each other. Called server-side at
 * validate / checkout when a customer applies a second code.
 *
 *   - Either combine_mode='none'      → false
 *   - Either combine_mode='except' lists the other's id → false
 *   - Otherwise (any mix of 'all' / 'except' with no exclusion match) → true
 *
 * The legacy boolean `combinable` is honoured as a fallback when
 * combine_mode is absent (e.g. on rows that haven't been migrated yet).
 */
export function canCombineDiscounts(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return false; // same code can't combine with itself

  const modeOf = (d) => {
    if (d.combine_mode === 'none' || d.combine_mode === 'all' || d.combine_mode === 'except') {
      return d.combine_mode;
    }
    return d.combinable ? 'all' : 'none';
  };

  const aMode = modeOf(a);
  const bMode = modeOf(b);
  if (aMode === 'none' || bMode === 'none') return false;

  const aExcl = Array.isArray(a.excluded_code_ids) ? a.excluded_code_ids : [];
  const bExcl = Array.isArray(b.excluded_code_ids) ? b.excluded_code_ids : [];
  if (aMode === 'except' && b.id && aExcl.includes(b.id)) return false;
  if (bMode === 'except' && a.id && bExcl.includes(a.id)) return false;

  return true;
}

/**
 * Is this customer allowed to redeem the discount? Case-insensitive match
 * against `eligible_customer_emails`. Empty/missing list means everyone
 * is eligible (no manual restriction).
 *
 * Called server-side at validate / checkout time. Returns true on any
 * unset/empty inputs — manual eligibility is purely additive and only
 * narrows the audience when populated.
 */
export function isCustomerEligibleForDiscount(customerEmail, discount) {
  if (!discount) return false;
  const list = Array.isArray(discount.eligible_customer_emails) ? discount.eligible_customer_emails : [];
  if (list.length === 0) return true; // no manual restriction
  if (!customerEmail) return false; // guest with no email can't satisfy an allowlist
  const needle = String(customerEmail).trim().toLowerCase();
  return list.some((e) => String(e).trim().toLowerCase() === needle);
}

/**
 * Pure helper: does this product belong to the discount's scope?
 * Used by the editor for the live preview and by the server-side
 * checkout/validation path to pick the eligible subset of the cart.
 *
 * `product` is the API product shape (id, category_id, tags).
 * `discount` is the persisted discount row.
 *
 *   applies_to='all'      → always true
 *   applies_to='product'  → product.id ∈ scope_product_ids
 *   applies_to='category' → product.category_id ∈ scope_category_ids
 *   applies_to='tag'      → product.tags ∩ scope_tags ≠ ∅ (case-insensitive)
 */
export function isProductEligibleForDiscount(product, discount) {
  if (!product || !discount) return false;
  const scope = discount.applies_to || 'all';
  if (scope === 'all') return true;

  if (scope === 'product') {
    const ids = Array.isArray(discount.scope_product_ids) ? discount.scope_product_ids : [];
    return ids.includes(product.id);
  }

  if (scope === 'category') {
    const ids = Array.isArray(discount.scope_category_ids) ? discount.scope_category_ids : [];
    return product.category_id != null && ids.includes(product.category_id);
  }

  if (scope === 'tag') {
    const want = (Array.isArray(discount.scope_tags) ? discount.scope_tags : []).map((t) =>
      String(t).toLowerCase(),
    );
    if (want.length === 0) return false;
    const have = (Array.isArray(product.tags) ? product.tags : []).map((t) => String(t).toLowerCase());
    return have.some((t) => want.includes(t));
  }

  return false;
}

/**
 * Compute discount application against a list of cart lines, server-side.
 * Each line: { product, qty, unit_price }. Eligible lines = those matching
 * the discount's scope. Returns { eligible_subtotal, discount_amount, gift_lines }.
 *
 * Math rules:
 *   - percentage: discount_amount = round(eligible_subtotal * value / 100, 2)
 *   - fixed:      discount_amount = min(value, eligible_subtotal)
 *   - free_gift:  discount_amount=0; gift_lines lists the candidate gift(s)
 *                 the checkout should add to the cart at $0. The checkout
 *                 service picks the first in-stock product from
 *                 gift_product_ids — out-of-stock products are skipped.
 *   - free_shipping / bogo: 0 here (handled separately at checkout)
 *
 * Minimum-order is enforced here only for free_gift (no gift unless the
 * cart subtotal meets the threshold). Other gating — expiry, channels,
 * customer-eligibility, usage limits — is out of scope for this helper;
 * caller checks those first.
 */
export function applyDiscountToLines(discount, lines) {
  const safeLines = Array.isArray(lines) ? lines : [];
  const eligibleLines = safeLines.filter((ln) => isProductEligibleForDiscount(ln.product, discount));
  const eligible_subtotal = eligibleLines.reduce(
    (s, ln) => s + Number(ln.unit_price || 0) * Number(ln.qty || 0),
    0,
  );

  let discount_amount = 0;
  let gift_lines = [];

  if (discount.type === 'percentage') {
    discount_amount = Math.round(eligible_subtotal * (Number(discount.value) || 0)) / 100;
  } else if (discount.type === 'fixed') {
    discount_amount = Math.min(Number(discount.value) || 0, eligible_subtotal);
  } else if (discount.type === 'free_gift') {
    const cart_subtotal = safeLines.reduce(
      (s, ln) => s + Number(ln.unit_price || 0) * Number(ln.qty || 0),
      0,
    );
    const threshold = Number(discount.minimum_order) || 0;
    if (cart_subtotal >= threshold) {
      const qty = Math.max(1, Number(discount.gift_quantity) || 1);
      gift_lines = (Array.isArray(discount.gift_product_ids) ? discount.gift_product_ids : []).map(
        (product_id) => ({ product_id, qty }),
      );
    }
  } else if (discount.type === 'bogo') {
    const units = [];
    for (const ln of eligibleLines) {
      const n = Math.max(0, Math.floor(Number(ln.qty) || 0));
      for (let k = 0; k < n; k += 1) units.push(Number(ln.unit_price || 0));
    }
    units.sort((a, b) => a - b);
    const freeCount = Math.floor(units.length / 2);
    const free = units.slice(0, freeCount).reduce((s, p) => s + p, 0);
    discount_amount = Math.round(free * 100) / 100;
  }

  return { eligible_subtotal, discount_amount, gift_lines };
}
