import { z } from 'zod';
import { CustomerSegmentEnum, CustomerStatusEnum, CustomerSourceEnum } from './customer.js';

export const SegmentTypeEnum = z.enum(['criteria', 'static']);

// ── Criteria DSL ─────────────────────────────────────────────────
//
// A criteria segment is a saved query, evaluated at send time. The
// shape stays small + categorical on purpose — every rule maps to a
// MySQL where-fragment so the evaluator can do the whole filter in
// one indexed query.
//
// Adding new rule kinds: extend the discriminated union below + the
// `RULE_HANDLERS` table in customer-segment.service.js. Keep the two
// in lockstep — the schema is the source of truth for which rules
// are valid; the handlers map them to SQL.

// Each rule is a discriminated union on (field, op). This keeps
// validation tight — `tags has_any` only accepts a string array,
// `total_spent gte` only a number, etc.
const RuleSchema = z.union([
  z.object({ field: z.literal('segment'), op: z.literal('eq'), value: CustomerSegmentEnum }),
  z.object({ field: z.literal('status'), op: z.literal('eq'), value: CustomerStatusEnum }),
  z.object({ field: z.literal('source'), op: z.literal('eq'), value: CustomerSourceEnum }),
  z.object({
    field: z.literal('tags'),
    op: z.enum(['has_any', 'has_all']),
    value: z.array(z.string().trim().min(1).max(48)).min(1).max(20),
  }),
  z.object({
    field: z.literal('total_spent'),
    op: z.enum(['gte', 'lte']),
    value: z.coerce.number().nonnegative(),
  }),
  z.object({
    field: z.literal('orders_count'),
    op: z.enum(['gte', 'lte']),
    value: z.coerce.number().int().nonnegative(),
  }),
  z.object({
    field: z.literal('last_order_at'),
    op: z.enum(['days_since_lt', 'days_since_gt', 'never']),
    // `never` ignores `value` but we keep the field for shape
    // uniformity — the evaluator switches on `op`.
    value: z.coerce.number().int().nonnegative().optional(),
  }),
  z.object({
    field: z.literal('created_at'),
    op: z.enum(['days_since_lt', 'days_since_gt']),
    value: z.coerce.number().int().nonnegative(),
  }),
  z.object({
    field: z.literal('city'),
    op: z.literal('contains'),
    value: z.string().trim().min(1).max(120),
  }),
]);

export const SegmentCriteriaSchema = z
  .object({
    match: z.enum(['all', 'any']).optional().default('all'),
    rules: z.array(RuleSchema).min(1).max(20),
  })
  .strict();

// ── CRUD ─────────────────────────────────────────────────────────

const baseShape = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  // Hex with optional alpha — #RGB, #RRGGBB, #RRGGBBAA.
  color: z
    .string()
    .trim()
    .regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/iu, 'Use #RRGGBB or #RGB')
    .optional()
    .nullable()
    .or(z.literal('')),
  type: SegmentTypeEnum.optional().default('criteria'),
  criteria: SegmentCriteriaSchema.optional().nullable(),
};

export const CustomerSegmentCreateSchema = z
  .object(baseShape)
  .strict()
  .superRefine((val, ctx) => {
    if (val.type === 'criteria' && !val.criteria) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['criteria'],
        message: 'Criteria segments require a criteria object',
      });
    }
    if (val.type === 'static' && val.criteria) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['criteria'],
        message: 'Static segments must not carry criteria — use add/remove members',
      });
    }
  });

export const CustomerSegmentUpdateSchema = z
  .object({
    name: baseShape.name.optional(),
    description: baseShape.description,
    color: baseShape.color,
    // `type` cannot change on update — swapping criteria↔static would
    // either silently drop member rows or stand up an empty audience.
    // To switch, delete + recreate.
    criteria: SegmentCriteriaSchema.optional().nullable(),
  })
  .strict();

export const CustomerSegmentQuerySchema = z
  .object({
    type: SegmentTypeEnum.optional(),
    q: z.string().trim().min(1).max(120).optional(),
    cursor: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  })
  .strict();

// Body of POST /customer-segments/:id/members  (static only)
export const SegmentMembershipSchema = z
  .object({
    customer_ids: z.array(z.string().trim().length(26)).min(1).max(500),
  })
  .strict();
