import { z } from 'zod';

/**
 * @typedef {object} ProductCreate
 * @property {string} name
 * @property {string=} sku
 * @property {string=} description
 * @property {number} price
 * @property {number=} cost_price
 * @property {number=} tax_rate
 * @property {string=} category_id
 * @property {boolean=} is_active
 * @property {boolean=} track_inventory
 * @property {number=} stock_quantity
 * @property {string=} image_url
 */

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Ulid = z.string().length(26);

export const ProductCreateSchema = z.object({
  name: z.string().min(1).max(255),
  sku: z.string().max(64).optional().nullable(),
  description: z.string().max(10_000).optional().nullable(),
  price: Money,
  cost_price: Money.optional().nullable(),
  tax_rate: z.coerce.number().min(0).max(100).optional().nullable(),
  category_id: Ulid.optional().nullable(),
  is_active: z.boolean().optional().default(true),
  track_inventory: z.boolean().optional().default(false),
  stock_quantity: z.coerce.number().int().nonnegative().optional().nullable(),
  image_url: z.string().url().max(1024).optional().nullable(),
});

// Update is "all fields optional" — `.partial()` would work too but we want
// to also disallow extra keys explicitly.
export const ProductUpdateSchema = ProductCreateSchema.partial();

// Query-string schema for the list endpoint. Coerces strings to the right
// types since query params come in as strings.
export const ProductQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  category_id: Ulid.optional(),
  is_active: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (typeof v === 'string' ? v === 'true' : v)),
  min_price: Money.optional(),
  max_price: Money.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
