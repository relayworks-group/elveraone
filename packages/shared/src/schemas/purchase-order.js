import { z } from 'zod';

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Id = z.string().trim().length(26);
const Qty = z.coerce.number().int().positive().max(1000000);
const ShortText = z.string().trim().min(1).max(255);

export const PurchaseOrderStatusEnum = z.enum(['draft', 'ordered', 'partial', 'received', 'cancelled']);

// A PO line is EITHER an existing product (product_id) OR a new product the PO
// introduces (name required → the server creates it inactive). Either way it
// carries an ordered quantity and a GST-exclusive unit cost.
export const PurchaseOrderLineSchema = z
  .object({
    product_id: Id.optional().nullable(),
    name: z.string().trim().min(1).max(255).optional(),
    sku: z.string().trim().max(120).optional().nullable(),
    quantity: Qty,
    unit_cost: Money,
  })
  .refine((l) => Boolean(l.product_id) || Boolean(l.name), {
    message: 'Each line needs a product_id or a name for a new product',
  });

const PurchaseOrderBaseShape = {
  supplier_name: ShortText,
  order_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD'),
  expected_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u)
    .optional()
    .nullable(),
  notes: z.string().trim().max(2000).optional().nullable().or(z.literal('')),
  status: z.enum(['draft', 'ordered']).optional().default('draft'),
};

export const PurchaseOrderCreateSchema = z
  .object({
    ...PurchaseOrderBaseShape,
    lines: z.array(PurchaseOrderLineSchema).min(1, 'At least one line is required').max(200),
  })
  .strict();

// PATCH — header fields + optionally replace the full line set. Lines can only
// be edited while the PO hasn't started receiving (enforced server-side).
export const PurchaseOrderUpdateSchema = z
  .object({
    ...PurchaseOrderBaseShape,
    lines: z.array(PurchaseOrderLineSchema).min(1).max(200).optional(),
  })
  .partial()
  .strict();

export const PurchaseOrderQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: PurchaseOrderStatusEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Receive (Jira 8.5). Omit `lines` to receive every outstanding unit; otherwise
// receive the given quantities per line item.
export const PurchaseOrderReceiveSchema = z
  .object({
    lines: z
      .array(z.object({ item_id: Id, quantity: Qty }).strict())
      .min(1)
      .max(200)
      .optional(),
  })
  .strict();
