import { z } from 'zod';

/**
 * @typedef {object} ProductCreate
 * @property {string} name
 * @property {string=} sku
 * @property {string=} description
 * @property {number} price                Selling (retail) price
 * @property {number=} sale_price          Optional discounted price (must be ≤ price)
 * @property {number=} tax_rate
 * @property {string=} category_id
 * @property {boolean=} visible_website
 * @property {boolean=} visible_pos
 * @property {boolean=} visible_wholesale
 * @property {boolean=} track_inventory
 * @property {number=} stock_quantity
 * @property {number=} low_stock_threshold Alert when stock falls to or below this
 * @property {string=} image_url           Primary image (used in lists/storefront)
 * @property {string[]=} images            Full gallery (storefront image carousel)
 * @property {string[]=} tags              Shopify-style tags (drive collections)
 *
 * Cost price is tracked per-PO (weighted average), not on the product row.
 */

const Money = z.coerce.number().nonnegative().multipleOf(0.01);

const SalePrice = z.preprocess((v) => {
  if (v === '' || v === null || v === undefined) return null;
  return Number(v) > 0 ? v : null;
}, Money.nullable().optional());
const Ulid = z.string().length(26);
const Bool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => (typeof v === 'string' ? v === 'true' : v));

export const VariationTypeSchema = z.enum(['size', 'color', 'size_color']);

const Tag = z
  .string()
  .trim()
  .min(1)
  .max(48)
  .regex(/^[A-Za-z0-9 &.\-_/+]+$/, 'Tags can contain letters, digits and basic punctuation only');
const TagsSchema = z.array(Tag).max(40);

export const ProductCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    sku: z.string().trim().max(64).optional().nullable(),
    description: z.string().max(10_000).optional().nullable(),
    price: Money,
    sale_price: SalePrice,
    tax_rate: z.coerce.number().min(0).max(100).optional().nullable(),
    category_id: Ulid.optional().nullable(),
    visible_website: z.boolean().optional().default(true),
    visible_pos: z.boolean().optional().default(true),
    visible_wholesale: z.boolean().optional().default(false),
    track_inventory: z.boolean().optional().default(false),
    stock_quantity: z.coerce.number().int().nonnegative().optional().nullable(),
    low_stock_threshold: z.coerce.number().int().nonnegative().optional().nullable(),
    image_url: z.string().url().max(1024).optional().nullable(),
    images: z.array(z.string().url().max(1024)).max(20).optional().nullable(),
    has_variations: z.boolean().optional().default(false),
    variation_type: VariationTypeSchema.optional().nullable(),
    tags: TagsSchema.optional().nullable(),
  })
  .refine((d) => d.sale_price == null || d.sale_price <= d.price, {
    message: 'sale_price must be less than or equal to price',
    path: ['sale_price'],
  });

// Update = every field optional (incl. price). We can't use `.partial()` on a
// refined schema, so unwrap the inner ZodObject first.
export const ProductUpdateSchema = ProductCreateSchema._def.schema
  .partial()
  .refine((d) => d.sale_price == null || d.price == null || d.sale_price <= d.price, {
    message: 'sale_price must be less than or equal to price',
    path: ['sale_price'],
  });

export const ProductQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  category_id: Ulid.optional(),
  visible_website: Bool.optional(),
  visible_pos: Bool.optional(),
  visible_wholesale: Bool.optional(),
  tag: z.string().trim().min(1).max(48).optional(),
  low_stock: Bool.optional(),
  min_price: Money.optional(),
  max_price: Money.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// ─── Product variations ───
// `name` is optional on create; the service derives it from size/color if
// missing (e.g. "Small / Red"). `price` is required so each SKU has its own
// selling price even if the parent's price changes later.

const VariationBaseObject = z.object({
  name: z.string().trim().min(1).max(255).optional(),
  sku: z.string().trim().max(64).optional().nullable(),
  size: z.string().trim().max(64).optional().nullable(),
  color: z.string().trim().max(64).optional().nullable(),
  price: Money,
  sale_price: SalePrice,
  stock_quantity: z.coerce.number().int().nonnegative().optional().nullable(),
  low_stock_threshold: z.coerce.number().int().nonnegative().optional().nullable(),
  image_url: z.string().url().max(1024).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export const VariationCreateSchema = VariationBaseObject.superRefine((d, ctx) => {
  if (!d.size && !d.color && !d.name) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['name'],
      message: 'At least one of size, color, or name is required',
    });
  }
  if (d.sale_price != null && d.sale_price > d.price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['sale_price'],
      message: 'sale_price must be less than or equal to price',
    });
  }
});

export const VariationUpdateSchema = VariationBaseObject.partial().superRefine((d, ctx) => {
  if (d.sale_price != null && d.price != null && d.sale_price > d.price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['sale_price'],
      message: 'sale_price must be less than or equal to price',
    });
  }
});
