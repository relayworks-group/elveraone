import { z } from 'zod';
import { ThemeSchema, AnnouncementSchema, HeaderSchema, FooterSchema } from './store-document.js';

// Hex colour like '#000', '#000000', or '#000000ff'.
const HexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Use a hex colour like #1A2B3C');

// CSS size: px / rem / em / % values. Keeps the legacy data model's
// flexibility ('48px', '3rem', '12%') without letting arbitrary CSS through.
const CssSize = z
  .string()
  .trim()
  .regex(/^\d+(\.\d+)?(px|rem|em|%)$/, "Use a CSS size like '48px' or '3rem'");

const PaymentMethodsSchema = z
  .object({
    stripe_enabled: z.boolean().optional().default(false),
    // The publishable key is safe to expose; the secret key never lives here.
    stripe_key: z.string().trim().max(255).optional().nullable(),
    paypal_enabled: z.boolean().optional().default(false),
    paypal_email: z.string().trim().email().max(255).optional().nullable().or(z.literal('')),
    afterpay_enabled: z.boolean().optional().default(false),
    apple_pay_enabled: z.boolean().optional().default(false),
    google_pay_enabled: z.boolean().optional().default(false),
    zip_enabled: z.boolean().optional().default(false),
  })
  .strict()
  .nullable();

const NavigationLinkSchema = z
  .object({
    label: z.string().trim().min(1).max(64),
    url: z.string().trim().min(1).max(512),
  })
  .strict();

const NavigationLinksSchema = z.array(NavigationLinkSchema).max(20).nullable();

// Per-integration: enabled + account id (analytics property, Pixel id, etc.)
const IntegrationsSchema = z
  .object({
    google_analytics: z
      .object({ enabled: z.boolean().optional(), account_id: z.string().trim().max(64).optional() })
      .strict()
      .optional(),
    meta_pixel: z
      .object({ enabled: z.boolean().optional(), account_id: z.string().trim().max(64).optional() })
      .strict()
      .optional(),
    klaviyo: z
      .object({ enabled: z.boolean().optional(), account_id: z.string().trim().max(64).optional() })
      .strict()
      .optional(),
    tiktok_pixel: z
      .object({ enabled: z.boolean().optional(), account_id: z.string().trim().max(64).optional() })
      .strict()
      .optional(),
  })
  .strict()
  .nullable();

const AliasDomainsSchema = z.array(z.string().trim().min(1).max(255)).max(10).nullable();

const ShippingZoneSchema = z
  .object({
    id: z.string().trim().min(1).max(26),
    label: z.string().trim().min(1).max(64),
    countries: z.array(z.string().trim().length(2)).max(60),
    rate: z.coerce.number().nonnegative().multipleOf(0.01),
    free_over: z.coerce.number().nonnegative().multipleOf(0.01).nullable().optional(),
  })
  .strict();

const ShippingZonesSchema = z.array(ShippingZoneSchema).max(20).nullable();

// All fields optional — PATCH semantics. The storefront row is auto-created
// on first GET with sensible defaults, so callers never need to PUT the
// whole shape.
export const UpdateStoreSettingsSchema = z
  .object({
    store_name: z.string().trim().min(1).max(255),
    store_tagline: z.string().trim().max(255).nullable(),
    store_logo: z.string().trim().max(1024).url().nullable().or(z.literal('')),
    store_logo_size: CssSize,
    custom_domain: z.string().trim().max(255).nullable().or(z.literal('')),
    store_address: z.string().trim().max(512).nullable().or(z.literal('')),
    store_phone: z.string().trim().max(64).nullable().or(z.literal('')),
    store_email: z.string().trim().email().max(255).nullable().or(z.literal('')),
    abn_acn: z.string().trim().max(32).nullable().or(z.literal('')),
    gst_registered: z.boolean(),

    global_font: z.string().trim().min(1).max(64),
    global_heading_color: HexColor,
    global_body_color: HexColor,

    payment_methods: PaymentMethodsSchema,
    navigation_links: NavigationLinksSchema,
    footer_text: z.string().trim().max(512).nullable().or(z.literal('')),

    seo_title: z.string().trim().max(160).nullable().or(z.literal('')),
    seo_description: z.string().trim().max(320).nullable().or(z.literal('')),
    og_image_url: z.string().trim().max(1024).url().nullable().or(z.literal('')),

    integrations: IntegrationsSchema,
    alias_domains: AliasDomainsSchema,
    shipping_zones: ShippingZonesSchema,
    free_shipping_threshold: z.coerce.number().nonnegative().multipleOf(0.01).nullable(),
    guest_checkout_enabled: z.boolean(),

    // Storefront document chrome — theme tokens + announcement bar +
    // header + footer, edited in the page editor / theme tab.
    theme: ThemeSchema.nullable(),
    announcement: AnnouncementSchema.nullable(),
    storefront_header: HeaderSchema.nullable(),
    storefront_footer: FooterSchema.nullable(),
  })
  .partial()
  .strict();
