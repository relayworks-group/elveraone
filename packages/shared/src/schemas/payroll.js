import { z } from 'zod';

const Ulid = z.string().length(26);
// Money is rounded to cents server-side (DECIMAL(12,2)); accept any non-negative
// number rather than rejecting >2dp input.
const Money = z.coerce.number().nonnegative();

// Optional numeric identifier (TFN/BSB/account) — strips spaces, dashes and
// other separators, then requires the given digit count. Blank → omitted.
const optionalDigits = (min, max) =>
  z.preprocess(
    (v) => {
      if (v == null) return undefined;
      const digits = String(v).replace(/\D/g, '');
      return digits === '' ? undefined : digits;
    },
    z
      .string()
      .regex(new RegExp(`^\\d{${min},${max}}$`), `Must be ${min === max ? min : `${min}–${max}`} digits`)
      .optional(),
  );

// Optional email that treats blank as "not provided".
const OptionalEmail = z.preprocess(
  (v) => (v == null || String(v).trim() === '' ? undefined : String(v).trim()),
  z.string().email().max(255).optional(),
);

// ─── Enums ───
export const EmploymentTypeEnum = ['full_time', 'part_time', 'casual'];
export const EmploymentTypeSchema = z.enum(EmploymentTypeEnum);

export const PayBasisEnum = ['hourly', 'salary'];
export const PayBasisSchema = z.enum(PayBasisEnum);

// ATO PAYG withholding scale (see StaffMember.tax_scale).
export const TaxScaleEnum = ['1', '2', '3', '4'];
export const TaxScaleSchema = z.enum(TaxScaleEnum);

export const PayFrequencyEnum = ['weekly', 'fortnightly', 'monthly'];
export const PayFrequencySchema = z.enum(PayFrequencyEnum);

export const PayrunStatusEnum = ['draft', 'processed', 'paid'];
export const SuperStatusEnum = ['accrued', 'paid'];

// ─── Staff (Epic 9.1) ───
export const StaffCreateSchema = z.object({
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  email: OptionalEmail,
  phone: z.string().trim().max(40).optional().nullable(),
  employment_type: EmploymentTypeSchema.optional().default('full_time'),
  pay_basis: PayBasisSchema.optional().default('salary'),
  pay_rate: Money.optional().default(0),
  standard_hours: Money.optional().default(0),
  tax_scale: TaxScaleSchema.optional().default('2'),
  claims_tax_free_threshold: z.coerce.boolean().optional().default(true),
  has_help_debt: z.coerce.boolean().optional().default(false),
  super_rate: z.coerce.number().min(0).max(1).optional().default(0.12),
  super_fund_name: z.string().trim().max(255).optional().nullable(),
  super_member_number: z.string().trim().max(100).optional().nullable(),
  // Sensitive — encrypted at rest. Separators (spaces/dashes) are stripped.
  tfn: optionalDigits(8, 9),
  bank_bsb: optionalDigits(6, 6),
  bank_account: optionalDigits(4, 10),
  bank_account_name: z.string().trim().max(255).optional().nullable(),
  start_date: z.coerce.date().optional().nullable(),
  end_date: z.coerce.date().optional().nullable(),
  is_active: z.coerce.boolean().optional().default(true),
});

export const StaffUpdateSchema = StaffCreateSchema.partial();

export const StaffQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  is_active: z.coerce.boolean().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// ─── Pay runs (Epic 9.2/9.3/9.4) ───
const PayrunItemInputSchema = z.object({
  staff_member_id: Ulid,
  hours: Money.optional(),
  // Optional manual override of gross for this line (else derived from the staff
  // member's pay basis/rate and hours at process time).
  gross: Money.optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const PayrunCreateSchema = z.object({
  period_start: z.coerce.date(),
  period_end: z.coerce.date(),
  payment_date: z.coerce.date(),
  pay_frequency: PayFrequencySchema.optional().default('fortnightly'),
  // Omit to auto-build one draft line per active staff member.
  items: z.array(PayrunItemInputSchema).max(1000).optional(),
});

export const PayrunUpdateSchema = z.object({
  period_start: z.coerce.date().optional(),
  period_end: z.coerce.date().optional(),
  payment_date: z.coerce.date().optional(),
  pay_frequency: PayFrequencySchema.optional(),
  items: z.array(PayrunItemInputSchema).max(1000).optional(),
});

export const PayrunProcessSchema = z.object({}).optional();
export const PayrunMarkPaidSchema = z.object({
  payment_date: z.coerce.date().optional(),
});

export const PayrunQuerySchema = z.object({
  status: z.enum(PayrunStatusEnum).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// ─── Super contributions (Epic 9.5) ───
export const SuperContributionCreateSchema = z.object({
  staff_member_id: Ulid,
  amount: Money,
  quarter: z.string().trim().max(10).optional().nullable(),
  period_start: z.coerce.date().optional().nullable(),
  period_end: z.coerce.date().optional().nullable(),
  fund_name: z.string().trim().max(255).optional().nullable(),
});

export const SuperContributionQuerySchema = z.object({
  status: z.enum(SuperStatusEnum).optional(),
  staff_member_id: Ulid.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

export const SuperMarkPaidSchema = z.object({
  paid_date: z.coerce.date().optional(),
});
