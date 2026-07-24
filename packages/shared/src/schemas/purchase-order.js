import { z } from 'zod';

const Ulid = z.string().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Qty = z.coerce.number().int().positive();

// A PO line either references an existing product_id or introduces a new one
// (name required either way; a line with no product_id creates an inactive Product on receive).
const PurchaseOrderItemSchema = z.object({
  product_id: Ulid.optional().nullable(),
  name: z.string().trim().min(1).max(255),
  sku: z.string().trim().max(64).optional().nullable(),
  quantity_ordered: Qty,
  unit_cost: Money,
});

export const PurchaseOrderCreateSchema = z.object({
  vendor_name: z.string().trim().min(1).max(255),
  po_number: z.string().trim().max(32).optional().nullable(),
  status: z.enum(['draft', 'ordered']).optional().default('draft'),
  order_date: z.coerce.date().optional().nullable(),
  expected_date: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(PurchaseOrderItemSchema).min(1),
});

export const PurchaseOrderUpdateSchema = z.object({
  vendor_name: z.string().trim().min(1).max(255).optional(),
  status: z.enum(['draft', 'ordered', 'cancelled']).optional(),
  order_date: z.coerce.date().optional().nullable(),
  expected_date: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(PurchaseOrderItemSchema).min(1).optional(),
});

// Receive: optionally specify per-line quantities to receive. Omitting `lines`
// receives all still-outstanding quantities.
export const ReceivePurchaseOrderSchema = z
  .object({
    lines: z
      .array(
        z.object({
          item_id: Ulid,
          quantity: z.coerce.number().int().positive(),
        }),
      )
      .optional(),
  })
  .optional()
  .default({});

export const PurchaseOrderQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: z
    .enum(['draft', 'ordered', 'partially_received', 'received', 'cancelled'])
    .optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
