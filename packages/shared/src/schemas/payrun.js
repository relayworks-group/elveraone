import { z } from 'zod';

export const PayrunStatusEnum = z.enum(['draft', 'processed', 'paid']);
export const PayrunFrequencyEnum = z.enum(['weekly', 'fortnightly', 'monthly']);

const Id = z.string().trim().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const DateStr = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

// A line names a staff member, optionally the hours worked (hourly staff) and
// an optional gross override — otherwise the server derives gross from the
// staff member's pay setup.
export const PayrunLineSchema = z
  .object({
    staff_id: Id,
    hours: z.coerce.number().nonnegative().max(1000).optional().nullable(),
    gross: Money.optional().nullable(),
  })
  .strict();

const PayrunBaseShape = {
  period_start: DateStr,
  period_end: DateStr,
  payment_date: DateStr,
  pay_frequency: PayrunFrequencyEnum.optional().default('fortnightly'),
  notes: z.string().trim().max(2000).optional().nullable().or(z.literal('')),
};

export const PayrunCreateSchema = z
  .object({
    ...PayrunBaseShape,
    lines: z.array(PayrunLineSchema).min(1, 'At least one staff line is required').max(500),
  })
  .strict();

// PATCH — header + optionally replace the lines (only while draft).
export const PayrunUpdateSchema = z
  .object({
    ...PayrunBaseShape,
    lines: z.array(PayrunLineSchema).min(1).max(500).optional(),
  })
  .partial()
  .strict();

export const PayrunQuerySchema = z.object({
  status: PayrunStatusEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Process / mark-paid take no body today.
export const PayrunProcessSchema = z.object({}).strict();

export const PayrunMarkPaidSchema = z.object({ payment_date: DateStr.optional() }).strict();

// Lodge Single Touch Payroll for a processed run — no body today.
export const PayrunLodgeStpSchema = z.object({}).strict();
