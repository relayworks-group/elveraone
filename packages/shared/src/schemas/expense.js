import { z } from 'zod';

const Ulid = z.string().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);

export const GstStatusEnum = ['taxable', 'gst_free', 'input_taxed'];
export const GstStatusSchema = z.enum(GstStatusEnum);

const AttachmentSchema = z.object({
  url: z.string().url().max(1024),
  name: z.string().trim().max(255).optional().nullable(),
});

export const ExpenseCreateSchema = z.object({
  vendor_name: z.string().trim().max(255).optional().nullable(),
  category_account_id: Ulid.optional().nullable(),
  payment_account_id: Ulid.optional().nullable(),
  expense_date: z.coerce.date(),
  description: z.string().trim().max(500).optional().nullable(),
  reference: z.string().trim().max(100).optional().nullable(),
  // `total` is the GST-inclusive amount off the receipt. GST + subtotal are
  // derived server-side unless gst_amount is supplied explicitly.
  total: Money,
  gst_amount: Money.optional().nullable(),
  gst_status: GstStatusSchema.optional().default('taxable'),
  status: z.enum(['unpaid', 'paid']).optional().default('unpaid'),
  attachments: z.array(AttachmentSchema).max(20).optional().nullable(),
});

export const ExpenseUpdateSchema = ExpenseCreateSchema.partial();

export const ExpenseQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: z.enum(['unpaid', 'paid']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
