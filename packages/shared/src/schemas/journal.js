import { z } from 'zod';

const Ulid = z.string().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);

// A single ledger line. Exactly one of debit/credit must be positive.
const JournalLineSchema = z
  .object({
    account_id: Ulid,
    debit: Money.optional().default(0),
    credit: Money.optional().default(0),
    description: z.string().trim().max(500).optional().nullable(),
  })
  .refine((l) => (l.debit > 0) !== (l.credit > 0), {
    message: 'Each line must have exactly one of debit or credit greater than zero',
    path: ['debit'],
  });

export const ManualJournalCreateSchema = z
  .object({
    entry_date: z.coerce.date(),
    memo: z.string().trim().max(500).optional().nullable(),
    lines: z.array(JournalLineSchema).min(2),
  })
  .refine(
    (j) => {
      const debit = j.lines.reduce((s, l) => s + l.debit, 0);
      const credit = j.lines.reduce((s, l) => s + l.credit, 0);
      // Compare in integer cents to avoid float drift.
      return Math.round(debit * 100) === Math.round(credit * 100);
    },
    { message: 'Total debits must equal total credits', path: ['lines'] },
  );

export const JournalQuerySchema = z.object({
  source_type: z.enum(['sale', 'expense', 'purchase_receipt', 'invoice', 'manual']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});
