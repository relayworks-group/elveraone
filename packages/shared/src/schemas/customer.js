import { z } from 'zod';

export const CustomerSegmentEnum = z.enum(['retail', 'wholesale']);
export const CustomerStatusEnum = z.enum(['active', 'at_risk', 'churned']);
export const CustomerSourceEnum = z.enum([
  'website',
  'referral',
  'social',
  'advertising',
  'pos',
  'import',
  'other',
]);

const ShortText = z.string().trim().max(255);
const Phone = z.string().trim().max(64).optional().nullable().or(z.literal(''));

const AddressSchema = z
  .object({
    line1: z.string().trim().max(255).optional(),
    line2: z.string().trim().max(255).optional(),
    city: z.string().trim().max(120).optional(),
    state: z.string().trim().max(64).optional(),
    postcode: z.string().trim().max(32).optional(),
    country: z.string().trim().max(64).optional(),
  })
  .strict()
  .partial();

// `email` is stored lower-cased server-side, so we trim and lower the
// wire value too. Empty strings round-trip as `null` for nullable
// fields so the client can clear them.
const EmailSchema = z.string().trim().toLowerCase().email().max(255);

const baseShape = {
  name: ShortText.min(1, 'Name is required'),
  email: EmailSchema,
  phone: Phone,
  company: ShortText.optional().nullable().or(z.literal('')),
  city: ShortText.optional().nullable().or(z.literal('')),
  address: AddressSchema.optional().default({}),
  segment: CustomerSegmentEnum.optional().default('retail'),
  status: CustomerStatusEnum.optional().default('active'),
  tags: z.array(z.string().trim().min(1).max(48)).max(30).optional().default([]),
  source: CustomerSourceEnum.optional().nullable(),
  // Marketing opt-in. Required for a customer to be included in email/SMS
  // campaigns (AU Spam Act). The server records the consent timestamp/source.
  marketing_consent: z.boolean().optional(),
  notes: z.string().trim().max(4000).optional().nullable().or(z.literal('')),
  last_contact_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD')
    .optional()
    .nullable(),
};

export const CustomerCreateSchema = z.object(baseShape).strict();

// PATCH: any subset, including clearing nullable text fields with ''.
export const CustomerUpdateSchema = z.object(baseShape).partial().strict();

export const CustomerQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120).optional(),
    segment: CustomerSegmentEnum.optional(),
    status: CustomerStatusEnum.optional(),
    tag: z.string().trim().min(1).max(48).optional(),
    cursor: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  })
  .strict();
