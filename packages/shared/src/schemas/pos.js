import { z } from 'zod';

// A POS sale settles immediately, so the payment method decides which asset
// account the money lands in (cash → Cash at Bank, card → Stripe Clearing).
export const PosPaymentMethodEnum = z.enum(['cash', 'card']);

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Id = z.string().trim().length(26);
const Qty = z.coerce.number().int().positive().max(10000);

// A cart line is EITHER a catalogue product (server resolves the price — the
// client-sent price is ignored) OR an ad-hoc counter item (café items like a
// flat white that aren't in the catalogue, priced by the operator). Ad-hoc
// lines require a name + unit_price; product lines require a product_id.
export const PosSaleLineSchema = z
  .object({
    product_id: Id.optional().nullable(),
    variation_id: Id.optional().nullable(),
    // Ad-hoc only — ignored for product lines (server uses the DB price/name).
    name: z.string().trim().min(1).max(255).optional(),
    unit_price: Money.optional(),
    quantity: Qty.default(1),
  })
  .refine((l) => Boolean(l.product_id) || (Boolean(l.name) && l.unit_price != null), {
    message: 'Each line needs a product_id, or a name and unit_price for an ad-hoc item',
  });

export const PosSaleCreateSchema = z
  .object({
    lines: z.array(PosSaleLineSchema).min(1).max(200),
    payment_method: PosPaymentMethodEnum,
    // Optional gratuity, charged on top of the goods total (GST-free).
    tip_amount: Money.optional().default(0),
    // Optional CRM linkage — attaches the sale to an existing customer.
    customer_id: Id.optional().nullable(),
    // Where to email the "payment approved" receipt. Falls back to the linked
    // customer's address when omitted; a walk-in with neither gets no email.
    receipt_email: z.string().trim().toLowerCase().email().max(255).optional().nullable(),
    // Free-text terminal/register label for the receipt + reporting.
    terminal: z.string().trim().max(64).optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
  })
  .strict();

export const PosSaleQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  method: PosPaymentMethodEnum.optional(),
  status: z.enum(['paid', 'refunded']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
