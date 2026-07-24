import { z } from 'zod';

export const SuperContributionStatusEnum = z.enum(['accrued', 'paid']);

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const DateStr = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

export const SuperContributionCreateSchema = z
  .object({
    fund_name: z.string().trim().min(1).max(120),
    quarter: z.string().trim().max(20).optional().nullable().or(z.literal('')),
    amount: Money.refine((n) => n > 0, 'Amount must be greater than zero'),
    due_date: DateStr.optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable().or(z.literal('')),
  })
  .strict();

export const SuperContributionQuerySchema = z.object({
  status: SuperContributionStatusEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

export const SuperContributionMarkPaidSchema = z.object({ paid_date: DateStr.optional() }).strict();
