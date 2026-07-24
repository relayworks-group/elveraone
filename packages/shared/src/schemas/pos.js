import { z } from 'zod';

const Ulid = z.string().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);

export const PosPaymentMethodEnum = ['cash', 'card', 'other'];

const PosSaleItemSchema = z.object({
  product_id: Ulid,
  variation_id: Ulid.optional().nullable(),
  quantity: z.coerce.number().int().positive(),
  // Optional price override (e.g. manual discount at the till). When omitted the
  // server uses the product's current sale/retail price — never trust the client total.
  unit_price: Money.optional().nullable(),
});

export const PosSaleSchema = z.object({
  customer_id: Ulid.optional().nullable(),
  items: z.array(PosSaleItemSchema).min(1),
  payment_method: z.enum(PosPaymentMethodEnum).optional().default('cash'),
  discount_amount: Money.optional().default(0),
  note: z.string().trim().max(1000).optional().nullable(),
});
