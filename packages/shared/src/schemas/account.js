import { z } from 'zod';

export const AccountTypeEnum = z.enum(['asset', 'liability', 'equity', 'income', 'expense']);

// `code` is the accountant-facing handle (e.g. "1100"). Xero-style
// charts use 4-digit numerics; we allow free-form alphanumerics so a
// migrating workspace can keep "ASSET-1100" or similar if they have
// them in legacy data. Length-bounded to match the column.
const Code = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .regex(/^[A-Za-z0-9._-]+$/u, 'Use letters, numbers, dot, dash, underscore only');

const ShortName = z.string().trim().min(1).max(120);

const baseShape = {
  code: Code,
  name: ShortName,
  type: AccountTypeEnum,
  description: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  is_active: z.boolean().optional().default(true),
};

export const AccountCreateSchema = z.object(baseShape).strict();

// PATCH: every field optional. `type` IS editable here even though
// changing it would invalidate existing journal classifications — we
// let the service block the change at runtime when entries exist.
export const AccountUpdateSchema = z.object(baseShape).partial().strict();

export const AccountQuerySchema = z
  .object({
    type: AccountTypeEnum.optional(),
    // Include inactive accounts? Default off so the UI's dropdowns
    // don't pollute with deprecated rows.
    include_inactive: z.coerce.boolean().optional().default(false),
    q: z.string().trim().min(1).max(120).optional(),
  })
  .strict();
