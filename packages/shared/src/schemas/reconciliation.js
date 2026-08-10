import { z } from 'zod';

const Id = z.string().trim().length(26);
const ShortText = z.string().trim().min(1).max(255);
const Money = z.coerce.number().multipleOf(0.01);

// `order` is accepted by the schema so the shape is forward-compatible with POS
// / storefront settlement, but the service rejects it with a 422 today.
export const ReconciliationReferenceTypeEnum = z.enum(['account', 'invoice', 'expense', 'order']);

// 'inclusive' backs GST out of the line (how expenses behave by default);
// 'free' posts the gross with no split.
export const GstTreatmentEnum = z.enum(['inclusive', 'free']);

export const RuleDirectionEnum = z.enum(['money_in', 'money_out', 'any']);

// ─── Match / unmatch (Jira 6.8) ───

export const ReconciliationMatchSchema = z
  .object({
    imported_transaction_id: Id,
    reference_type: ReconciliationReferenceTypeEnum,
    reference_id: Id,
    // Only consulted by the 'account' path — invoice and expense matches
    // inherit the GST treatment already recorded on the source document.
    gst_treatment: GstTreatmentEnum.optional().default('inclusive'),
  })
  .strict();

export const ReconciliationUnmatchSchema = z
  .object({
    imported_transaction_id: Id,
  })
  .strict();

// ─── Rules (Jira 6.9) ───

const ReconciliationRuleBaseShape = {
  name: ShortText,
  // Lower runs first; ties broken by id so evaluation is deterministic.
  priority: z.coerce.number().int().min(0).max(10_000).optional().default(100),
  is_active: z.coerce.boolean().optional().default(true),
  // null = applies to every feed in the workspace.
  bank_account_id: Id.optional().nullable(),

  match_description_contains: z.string().trim().max(255).optional().nullable().or(z.literal('')),
  match_direction: RuleDirectionEnum.optional().default('any'),
  // All amount matchers compare against ABS(amount) — direction is already
  // covered by match_direction — so they are non-negative.
  match_amount: Money.nonnegative().optional().nullable(),
  match_amount_min: Money.nonnegative().optional().nullable(),
  match_amount_max: Money.nonnegative().optional().nullable(),

  action_account_id: Id,
  gst_treatment: GstTreatmentEnum.optional().default('inclusive'),
  // true posts the journal unattended from the sync worker.
  auto_apply: z.coerce.boolean().optional().default(false),
};

// A rule with no matcher at all would code every single line to one account.
// Reject it rather than let a merchant discover it after an unattended run.
const hasAnyMatcher = (v) =>
  !!v.match_description_contains ||
  (v.match_direction && v.match_direction !== 'any') ||
  v.match_amount != null ||
  v.match_amount_min != null ||
  v.match_amount_max != null;

const withRuleRefinements = (schema) =>
  schema
    .refine(hasAnyMatcher, {
      message: 'A rule needs at least one condition — it would otherwise match every transaction',
      path: ['match_description_contains'],
    })
    .refine(
      (v) =>
        v.match_amount_min == null || v.match_amount_max == null || v.match_amount_min <= v.match_amount_max,
      { message: 'Minimum amount must not exceed the maximum', path: ['match_amount_min'] },
    );

export const ReconciliationRuleCreateSchema = withRuleRefinements(
  z.object(ReconciliationRuleBaseShape).strict(),
);

// PATCH — partial, so the "needs a matcher" refinement cannot run against a
// single-field patch. The service re-validates the merged row instead.
export const ReconciliationRuleUpdateSchema = z
  .object(ReconciliationRuleBaseShape)
  .partial()
  .strict()
  .refine(
    (v) =>
      v.match_amount_min == null || v.match_amount_max == null || v.match_amount_min <= v.match_amount_max,
    { message: 'Minimum amount must not exceed the maximum', path: ['match_amount_min'] },
  );

export const ReconciliationRuleQuerySchema = z.object({
  is_active: z.coerce.boolean().optional(),
  bank_account_id: Id.optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(100),
});

// ─── Pure rules engine ───
//
// Lives here rather than in the API so the rule editor's live preview and the
// server run byte-identical logic. Follows the discount-code.js precedent of
// keeping pure domain predicates beside their schemas.

// Comparisons run in integer cents. Number() is mandatory: mysql2 returns
// DECIMAL columns as strings, and '110.00' > 100 is a string comparison.
const cents = (n) => Math.round(Number(n) * 100);

/**
 * Does this rule apply to this transaction? All configured conditions must
 * hold (AND); an unset condition is not a constraint.
 *
 * @param {{ amount: number|string, description?: string|null, merchant_name?: string|null, bank_account_id?: string }} txn
 * @param {object} rule
 * @returns {boolean}
 */
export function ruleMatches(txn, rule) {
  if (!txn || !rule) return false;

  // Feed scope — a null bank_account_id on the rule means "all feeds".
  if (rule.bank_account_id && rule.bank_account_id !== txn.bank_account_id) return false;

  const signed = cents(txn.amount);
  if (rule.match_direction === 'money_in' && signed <= 0) return false;
  if (rule.match_direction === 'money_out' && signed >= 0) return false;

  const abs = Math.abs(signed);
  if (rule.match_amount != null && abs !== cents(rule.match_amount)) return false;
  if (rule.match_amount_min != null && abs < cents(rule.match_amount_min)) return false;
  if (rule.match_amount_max != null && abs > cents(rule.match_amount_max)) return false;

  if (rule.match_description_contains) {
    const haystack = `${txn.description || ''} ${txn.merchant_name || ''}`.toLowerCase();
    if (!haystack.includes(String(rule.match_description_contains).toLowerCase())) return false;
  }

  return true;
}

/**
 * First matching rule, or null. `rules` must already be ordered — the API sorts
 * by (priority ASC, id ASC) so ties resolve to the older rule.
 *
 * @param {object} txn
 * @param {Array<object>} rules
 * @returns {object|null}
 */
export function evaluateRules(txn, rules) {
  if (!Array.isArray(rules)) return null;
  for (const rule of rules) {
    if (rule?.is_active === false) continue;
    if (ruleMatches(txn, rule)) return rule;
  }
  return null;
}
