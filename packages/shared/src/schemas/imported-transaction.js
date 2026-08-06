import { z } from 'zod';

const Id = z.string().trim().length(26);
const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

export const ImportedTransactionStatusEnum = z.enum(['unmatched', 'matched', 'ignored']);

export const ImportedTransactionQuerySchema = z.object({
  bank_account_id: Id.optional(),
  status: ImportedTransactionStatusEnum.optional(),
  from: IsoDate.optional(),
  to: IsoDate.optional(),
  // Substring over description + merchant_name.
  q: z.string().trim().min(1).max(255).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Bulk ignore/restore. Capped at 200 to match the page size — the UI can only
// select what it has loaded, and an unbounded list would hold a long write lock.
export const ImportedTransactionBulkIgnoreSchema = z
  .object({
    imported_transaction_ids: z.array(Id).min(1).max(200),
  })
  .strict();
