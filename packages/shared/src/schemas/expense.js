import { z } from 'zod';

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const Id = z.string().trim().length(26);
const ShortText = z.string().trim().min(1).max(255);

// A scanned receipt (PDF or image) uploaded via the presign flow. Mirrors the
// invoice attachment shape so the web upload widget is reusable.
export const ExpenseAttachmentSchema = z
  .object({
    key: z.string().trim().min(1).max(512),
    name: ShortText,
    type: z.string().trim().max(120).optional().default(''),
    size: z.number().int().nonnegative().optional().default(0),
    url: z.string().trim().url().max(2048),
  })
  .strict();

const ExpenseBaseShape = {
  payee: ShortText,
  description: z.string().trim().max(500).optional().nullable().or(z.literal('')),
  category: z.string().trim().max(64).optional().nullable().or(z.literal('')),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD'),
  total: Money.refine((n) => n > 0, 'Total must be greater than zero'),
  gst_free: z.coerce.boolean().optional().default(false),
  // Expense bucket (5xxx) + funding account (bank/AP). Validated server-side
  // against the workspace chart; omit to use the defaults.
  account_id: Id.optional().nullable(),
  paid_from_account_id: Id.optional().nullable(),
  reference: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  attachments: z.array(ExpenseAttachmentSchema).max(20).optional().default([]),
};

export const ExpenseCreateSchema = z.object(ExpenseBaseShape).strict();

// PATCH — every field optional; changing a financial field re-derives the
// journal server-side.
export const ExpenseUpdateSchema = z.object(ExpenseBaseShape).partial().strict();

export const ExpenseQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  category: z.string().trim().min(1).max(64).optional(),
  from: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u)
    .optional(),
  to: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u)
    .optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
