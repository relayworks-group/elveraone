import { z } from 'zod';

const Id = z.string().trim().length(26);
const Money = z.coerce.number().nonnegative().multipleOf(0.01);
const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

// Each line lands on one side of the ledger only — either debit OR
// credit, never both, never neither. The `superRefine` below enforces
// that mutual-exclusivity at the schema level; the service then
// checks the *whole* journal balances.
const ManualJournalLineSchema = z
  .object({
    account_id: Id,
    debit: Money.optional().default(0),
    credit: Money.optional().default(0),
    description: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  })
  .strict()
  .superRefine((val, ctx) => {
    const d = Number(val.debit) || 0;
    const c = Number(val.credit) || 0;
    if (d > 0 && c > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['credit'],
        message: 'A line cannot have both a debit and a credit',
      });
    }
    if (d === 0 && c === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['debit'],
        message: 'A line must have a debit or a credit',
      });
    }
  });

export const ManualJournalCreateSchema = z
  .object({
    date: IsoDate,
    memo: z.string().trim().max(255).optional().nullable().or(z.literal('')),
    // 2-line minimum (a real journal is at least DR/CR), 200-line
    // cap so a malformed import can't blow up a single transaction.
    lines: z.array(ManualJournalLineSchema).min(2).max(200),
  })
  .strict()
  .superRefine((val, ctx) => {
    // Schema-level balance check — same arithmetic the service does,
    // exposed here so a client integration test catches an unbalanced
    // payload without needing the API. The service's check is the
    // authoritative one (it accounts for DB-side rounding).
    const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    const totalDebit = round2(val.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
    const totalCredit = round2(val.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
    if (totalDebit !== totalCredit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lines'],
        message: `Journal does not balance — DR ${totalDebit.toFixed(2)} vs CR ${totalCredit.toFixed(2)}`,
      });
    }
    if (totalDebit === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lines'],
        message: 'Journal totals are zero — at least one line must have a debit or credit',
      });
    }
  });

export const ManualJournalQuerySchema = z
  .object({
    from: IsoDate.optional(),
    to: IsoDate.optional(),
    source_type: z
      .enum(['order', 'refund', 'expense', 'inventory_adjustment', 'payroll', 'manual'])
      .optional(),
    cursor: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  })
  .strict();
