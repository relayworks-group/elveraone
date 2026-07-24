import { z } from 'zod';

export const PayBasisEnum = z.enum(['salary', 'hourly']);
export const PayFrequencyEnum = z.enum(['weekly', 'fortnightly', 'monthly']);
export const StaffStatusEnum = z.enum(['active', 'inactive']);

const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const ShortText = z.string().trim().min(1).max(255);

// Sensitive fields accept an empty string (clear) or a plausibly-formatted
// value. Kept lenient on separators — the server strips non-digits before
// encrypting so '062-000' and '062000' both store the same digits.
const Tfn = z
  .string()
  .trim()
  .regex(/^\d{8,9}$/u, 'TFN must be 8–9 digits');
const Bsb = z
  .string()
  .trim()
  .regex(/^\d{3}-?\d{3}$/u, 'BSB must be 6 digits (e.g. 062-000)');
const BankAccount = z
  .string()
  .trim()
  .regex(/^\d{4,10}$/u, 'Account number must be 4–10 digits');

const StaffBaseShape = {
  name: ShortText,
  email: z.string().trim().toLowerCase().email().max(255).optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(64).optional().nullable().or(z.literal('')),
  job_title: z.string().trim().max(120).optional().nullable().or(z.literal('')),
  pay_basis: PayBasisEnum.optional().default('salary'),
  pay_rate: Money,
  standard_hours: z.coerce.number().nonnegative().max(1000).optional().nullable(),
  pay_frequency: PayFrequencyEnum.optional().default('fortnightly'),
  super_fund_name: z.string().trim().max(120).optional().nullable().or(z.literal('')),
  super_member_number: z.string().trim().max(64).optional().nullable().or(z.literal('')),
  super_rate: z.coerce.number().min(0).max(100).optional().nullable(),
  start_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD')
    .optional()
    .nullable(),
  status: StaffStatusEnum.optional().default('active'),
  // Leave balances in hours. Normally accrue automatically on pay-run process;
  // settable here for opening balances / manual adjustments.
  annual_leave_balance: z.coerce.number().min(0).max(100000).optional().nullable(),
  sick_leave_balance: z.coerce.number().min(0).max(100000).optional().nullable(),
  // Encrypted at rest. Send '' to clear a stored value.
  tfn: Tfn.optional().nullable().or(z.literal('')),
  bank_bsb: Bsb.optional().nullable().or(z.literal('')),
  bank_account: BankAccount.optional().nullable().or(z.literal('')),
};

export const StaffCreateSchema = z.object(StaffBaseShape).strict();
export const StaffUpdateSchema = z.object(StaffBaseShape).partial().strict();

export const StaffQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: StaffStatusEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
