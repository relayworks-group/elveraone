import { z } from 'zod';

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const PositiveInt = z.coerce.number().int().positive();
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

const DiscountTypeSchema = z.enum(['percentage', 'fixed', 'free_shipping', 'bogo']);
const AppliesToSchema = z.enum(['all', 'category', 'product']);

const ChannelsSchema = z
  .object({
    storefront: z.boolean().optional(),
    pos: z.boolean().optional(),
    wholesale: z.boolean().optional(),
  })
  .nullable()
  .optional();

// percentage → 0 < value <= 100; fixed → > 0; free_shipping / bogo → no
// constraint on value (they ignore it).
const valueValid = (data) => {
  if (data.type === 'percentage') return data.value > 0 && data.value <= 100;
  if (data.type === 'fixed') return data.value > 0;
  return true;
};
const valueValidIssue = {
  message: 'For percentage discounts value must be between 0 and 100',
  path: ['value'],
};

export const DiscountCodeCreateSchema = z
  .object({
    code: DiscountCodeString,
    name: z.string().trim().max(255).optional().nullable(),
    type: DiscountTypeSchema,
    value: Money.optional().default(0),
    minimum_order: Money.optional().default(0),
    usage_limit: PositiveInt.nullable().optional(),
    start_date: z.coerce.date().nullable().optional(),
    expiry_date: z.coerce.date().nullable().optional(),
    is_active: z.boolean().optional().default(true),
    description: z.string().trim().max(255).optional().nullable(),
    customer_segment: z.string().trim().max(64).optional().nullable(),
    applies_to: AppliesToSchema.optional().default('all'),
    combinable: z.boolean().optional().default(false),
    channels: ChannelsSchema,
  })
  .refine(valueValid, valueValidIssue);

// Update lets every field be optional. `partial()` can't sit on a refined
// schema directly, so unwrap to the raw object first.
export const DiscountCodeUpdateSchema = DiscountCodeCreateSchema._def.schema.partial().refine(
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
);

export const DiscountCodeQuerySchema = z.object({
  q: z.string().trim().min(1).max(64).optional(),
  is_active: Bool.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

export const DiscountTypeEnum = DiscountTypeSchema;
