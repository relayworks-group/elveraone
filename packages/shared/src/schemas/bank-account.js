import { z } from 'zod';

const Id = z.string().trim().length(26);
const ShortText = z.string().trim().min(1).max(255);

// 'manual' is the absence of a provider — the merchant keyed the account in by
// hand and imports statements some other way. Stored as NULL, not the string.
export const BankProviderEnum = z.enum(['basiq', 'plaid', 'manual']);

const BankAccountBaseShape = {
  name: ShortText,
  // The 1xxx asset row this feed posts into. Validated server-side as an
  // active, in-workspace account of type 'asset'.
  chart_account_id: Id,
  institution: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  // Display tail only, e.g. '••••4321'. Never the full account number.
  masked_number: z.string().trim().max(64).optional().nullable().or(z.literal('')),
  currency: z
    .string()
    .trim()
    .length(3)
    .regex(/^[A-Z]{3}$/u, 'Use a 3-letter ISO currency code')
    .optional()
    .default('AUD'),
  is_active: z.coerce.boolean().optional().default(true),
};

// `provider` and `provider_account_id` are deliberately absent: they are set by
// the connect-finalise flow, never by a client, or a merchant could claim
// another workspace's provider account id.
export const BankAccountCreateSchema = z.object(BankAccountBaseShape).strict();

export const BankAccountUpdateSchema = z.object(BankAccountBaseShape).partial().strict();

export const BankAccountQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  provider: BankProviderEnum.optional(),
  is_active: z.coerce.boolean().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
