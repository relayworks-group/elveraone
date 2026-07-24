import { z } from 'zod';

const IsoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, 'Use YYYY-MM-DD');

// `basis` is informational today — the posting service already wrote
// journals in the basis the workspace was on at posting time. When
// pure-accrual issue-time invoice postings ship (Jira 7.x), `basis=cash`
// will additionally filter those out so a cash-basis BAS only sums
// money-moved entries. For now: pass-through metadata.
export const ReportBasisEnum = z.enum(['accrual', 'cash']);

export const TrialBalanceQuerySchema = z
  .object({
    from: IsoDate.optional(),
    to: IsoDate.optional(),
    basis: ReportBasisEnum.optional().default('accrual'),
    // Hide zero-balance accounts from the response. Default off so
    // accountants see every account they've posted to in the period
    // (even when it nets to zero, which can itself be diagnostic).
    hide_zero: z.coerce.boolean().optional().default(false),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.from > val.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: '`to` must be on or after `from`',
      });
    }
  });

// Balance sheet is a point-in-time snapshot — there's no `from`, only
// `asOf` (the cutoff date). All journals dated on or before `asOf`
// contribute. Defaults to "today" when omitted so a quick health-check
// request returns the current state.
export const BalanceSheetQuerySchema = z
  .object({
    asOf: IsoDate.optional(),
    basis: ReportBasisEnum.optional().default('accrual'),
    hide_zero: z.coerce.boolean().optional().default(false),
  })
  .strict();

// Profit & loss spans a period — same shape as the TB query (from/to).
// `hide_zero` defaults to `true` here because P&Ls are typically shown
// without empty rows (the TB is the report where every account belongs).
export const ProfitAndLossQuerySchema = z
  .object({
    from: IsoDate.optional(),
    to: IsoDate.optional(),
    basis: ReportBasisEnum.optional().default('accrual'),
    hide_zero: z.coerce.boolean().optional().default(true),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.from > val.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: '`to` must be on or after `from`',
      });
    }
  });

// Cash flow spans a period. No `basis` arg — a direct-method cash-
// flow statement walks actual cash account activity, so accrual /
// cash basis don't affect what shows up here.
export const CashFlowQuerySchema = z
  .object({
    from: IsoDate.optional(),
    to: IsoDate.optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.from > val.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: '`to` must be on or after `from`',
      });
    }
  });

// BAS is AU-specific. `basis` will matter when the workspace is on
// cash basis BAS (the ATO offers both), so we accept it; the service
// currently treats it as informational since our journal model already
// captures money-moved events.
export const BasQuerySchema = z
  .object({
    from: IsoDate.optional(),
    to: IsoDate.optional(),
    basis: ReportBasisEnum.optional().default('accrual'),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.from && val.to && val.from > val.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: '`to` must be on or after `from`',
      });
    }
  });
