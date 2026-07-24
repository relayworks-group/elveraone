import { z } from 'zod';

const Id = z.string().trim().length(26);
const Money = z.coerce.number().positive().multipleOf(0.01);
const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

export const PaymentMethodEnum = z.enum(['bank_transfer', 'card', 'cash', 'cheque', 'other']);

export const InvoiceMarkPaidSchema = z
  .object({
    amount: Money,
    payment_date: IsoDate,
    bank_account_id: Id,
    payment_method: PaymentMethodEnum.optional().default('bank_transfer'),
    reference: z.string().trim().max(255).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .strict();
