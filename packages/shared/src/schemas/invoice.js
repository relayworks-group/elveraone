import { z } from 'zod';

// ── Enums ────────────────────────────────────────────────────────

// AU BAS-relevant GST classifications. The new design mostly only
// uses gst / gst_free, but BAS reports need all four so we accept
// them all up-front.
export const GstStatusEnum = z.enum(['gst', 'gst_free', 'input_taxed', 'export']);

// `approved` = reviewed and locked but NOT yet emailed (INV-103) — lets a
// reviewer sign off without sending. `partial` = paid_amount > 0 but < total.
export const InvoiceStatusEnum = z.enum(['draft', 'approved', 'sent', 'partial', 'paid', 'overdue', 'void']);

// Whether a line's `rate` already includes GST (INV-104). 'exclusive' (the
// historical default) adds GST on top; 'inclusive' backs it out of the rate.
export const GstModeEnum = z.enum(['exclusive', 'inclusive']);

// ── Primitives ────────────────────────────────────────────────────

const Id = z.string().trim().length(26);
const ShortText = z.string().trim().max(255);
const Description = z.string().trim().min(1).max(512);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Quantity = z.coerce.number().nonnegative().multipleOf(0.001);
const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

// ── Line items + attachments ──────────────────────────────────────

// Lines on input — totals are server-computed, so the client only
// sends quantity/rate/gst_status. `id` is optional: if present we
// preserve it (so editor selection survives a save), otherwise we
// mint one.
export const InvoiceLineInputSchema = z
  .object({
    id: Id.optional(),
    // Optional link to a catalogue product (INV-105). When set, the editor
    // prefills description/sku/rate; we still snapshot the text so the line
    // is stable even if the product later changes or is deleted.
    product_id: Id.optional().nullable(),
    sku: z.string().trim().max(64).optional().nullable().or(z.literal('')),
    description: Description,
    quantity: Quantity.default(1),
    rate: Money.default(0),
    gst_status: GstStatusEnum.optional().default('gst'),
    // Is `rate` GST-inclusive or exclusive (INV-104)?
    gst_mode: GstModeEnum.optional().default('exclusive'),
  })
  .strict();

export const InvoiceAttachmentSchema = z
  .object({
    key: z.string().trim().min(1).max(512),
    name: ShortText,
    type: z.string().trim().max(120).optional().default(''),
    size: z.number().int().nonnegative().optional().default(0),
    url: z.string().trim().url().max(2048),
  })
  .strict();

// ── Create / Update bodies ────────────────────────────────────────

const InvoiceBaseShape = {
  invoice_number: ShortText.optional(), // server mints if absent
  customer_name: ShortText.min(1, 'Customer name is required'),
  customer_email: z.string().trim().email().max(255).optional().nullable().or(z.literal('')),
  customer_address: z.string().trim().max(512).optional().nullable().or(z.literal('')),
  issue_date: IsoDate,
  due_date: IsoDate.optional().nullable(),
  terms: ShortText.optional().nullable().or(z.literal('')),
  status: InvoiceStatusEnum.optional(),
  bank_account_id: Id.optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable().or(z.literal('')),
  attachments: z.array(InvoiceAttachmentSchema).max(20).optional().default([]),
};

export const InvoiceCreateSchema = z
  .object({
    ...InvoiceBaseShape,
    items: z.array(InvoiceLineInputSchema).min(1, 'At least one line item is required').max(200),
  })
  .strict();

// PATCH: any subset; if `items` is provided it's a FULL replacement so
// the editor doesn't have to track per-row dirty state.
export const InvoiceUpdateSchema = z
  .object({
    ...InvoiceBaseShape,
    items: z.array(InvoiceLineInputSchema).min(1).max(200).optional(),
    paid_amount: Money.optional(),
  })
  .partial()
  .strict();

// ── List query ───────────────────────────────────────────────────

export const InvoiceQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120).optional(),
    status: InvoiceStatusEnum.optional(),
    customer: z.string().trim().min(1).max(255).optional(),
    issue_from: IsoDate.optional(),
    issue_to: IsoDate.optional(),
    due_from: IsoDate.optional(),
    due_to: IsoDate.optional(),
    cursor: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  })
  .strict();

// ── POST /v1/invoices/:id/send ────────────────────────────────────

// Optional overrides at send time. `to` defaults to the invoice's
// customer_email; `message` is a freeform note woven into the email
// body above the standard "please find attached" copy. `subject`
// override is supported because some customers route by subject
// pattern.
export const InvoiceSendSchema = z
  .object({
    to: z.string().trim().email().max(255).optional(),
    cc: z.array(z.string().trim().email().max(255)).max(5).optional(),
    subject: ShortText.optional(),
    message: z.string().trim().max(2000).optional(),
  })
  .strict();
