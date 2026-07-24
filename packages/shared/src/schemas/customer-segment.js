import { z } from 'zod';

const TagString = z.string().trim().min(1).max(48);
const Ulid = z.string().trim().min(1).max(26);

export const SegmentKindSchema = z.enum(['dynamic', 'static']);
export const SegmentKindEnum = SegmentKindSchema;

// Criteria for DYNAMIC segments. Every field is optional; an empty object
// matches every customer. `match` decides whether the present rules are
// AND-ed ('all', default) or OR-ed ('any'). Evaluated by
// `evaluateSegmentCriteria` — the same function on client preview and
// server send.
export const SegmentCriteriaSchema = z
  .object({
    match: z.enum(['all', 'any']).optional().default('all'),
    min_total_spent: z.coerce.number().nonnegative().optional().nullable(),
    max_total_spent: z.coerce.number().nonnegative().optional().nullable(),
    min_orders_count: z.coerce.number().int().nonnegative().optional().nullable(),
    max_orders_count: z.coerce.number().int().nonnegative().optional().nullable(),
    tags_any: z.array(TagString).max(50).optional().nullable(),
    unsubscribed: z.boolean().optional().nullable(),
    created_after: z.coerce.date().optional().nullable(),
    created_before: z.coerce.date().optional().nullable(),
  })
  .strip();

const segmentObject = z.object({
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(500).optional().nullable(),
  kind: SegmentKindSchema.optional().default('dynamic'),
  criteria: SegmentCriteriaSchema.optional().nullable(),
});

// Dynamic segments carry criteria (may be empty → everyone); static
// segments manage membership through the members endpoint and ignore criteria.
const criteriaConsistent = (d) => {
  if (d.kind === 'static') return true;
  return true; // dynamic accepts null/empty criteria (= all customers)
};

export const SegmentCreateSchema = segmentObject.refine(criteriaConsistent, {
  message: 'Invalid segment configuration',
  path: ['criteria'],
});

export const SegmentUpdateSchema = segmentObject.partial();

export const SegmentQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  kind: SegmentKindSchema.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Body for static-membership add/remove.
export const SegmentMembersSchema = z.object({
  customer_ids: z.array(Ulid).min(1).max(1000),
});

/**
 * Does a customer satisfy a dynamic segment's criteria? Pure — used by the
 * editor's live preview and by the server when a campaign resolves its
 * audience.
 *
 * `customer` is the API customer shape (total_spent, orders_count, tags,
 * unsubscribed_at, created_at). An empty/omitted criteria object matches
 * everyone. Rules present are combined per `criteria.match` ('all' | 'any').
 */
export function evaluateSegmentCriteria(customer, criteria) {
  if (!customer) return false;
  const c = criteria || {};
  const checks = [];

  const spent = Number(customer.total_spent || 0);
  const orders = Number(customer.orders_count || 0);
  const tags = Array.isArray(customer.tags) ? customer.tags.map((t) => String(t).toLowerCase()) : [];

  if (c.min_total_spent != null) checks.push(spent >= Number(c.min_total_spent));
  if (c.max_total_spent != null) checks.push(spent <= Number(c.max_total_spent));
  if (c.min_orders_count != null) checks.push(orders >= Number(c.min_orders_count));
  if (c.max_orders_count != null) checks.push(orders <= Number(c.max_orders_count));

  if (Array.isArray(c.tags_any) && c.tags_any.length) {
    const want = c.tags_any.map((t) => String(t).toLowerCase());
    checks.push(want.some((t) => tags.includes(t)));
  }

  if (typeof c.unsubscribed === 'boolean') {
    const isUnsub = Boolean(customer.unsubscribed_at);
    checks.push(c.unsubscribed ? isUnsub : !isUnsub);
  }

  if (c.created_after != null) {
    checks.push(new Date(customer.created_at).getTime() >= new Date(c.created_after).getTime());
  }
  if (c.created_before != null) {
    checks.push(new Date(customer.created_at).getTime() <= new Date(c.created_before).getTime());
  }

  if (checks.length === 0) return true; // empty criteria = everyone
  return c.match === 'any' ? checks.some(Boolean) : checks.every(Boolean);
}
