import { z } from 'zod';

const Ulid = z.string().length(26);
const Bool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => (typeof v === 'string' ? v === 'true' : v));

export const AccountTypeEnum = ['asset', 'liability', 'equity', 'revenue', 'expense'];
export const AccountTypeSchema = z.enum(AccountTypeEnum);

export const AccountCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .regex(/^[A-Za-z0-9.\-]+$/, 'Account code may contain letters, digits, dots and dashes'),
  name: z.string().trim().min(1).max(255),
  type: AccountTypeSchema,
  description: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export const AccountUpdateSchema = AccountCreateSchema.partial();

export const AccountQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  type: AccountTypeSchema.optional(),
  is_active: Bool.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional().default(200),
});

// Body is empty; the seeder is idempotent and derives everything server-side.
export const SeedDefaultAccountsSchema = z.object({}).optional();

export { Ulid as AccountUlid };
