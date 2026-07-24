import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';

const { Account } = db;

/**
 * Default chart of accounts. Numbering follows the Xero-style ranges
 * accountants expect (1xxx assets, 2xxx liabilities, 3xxx equity,
 * 4xxx income, 5xxx expense), trimmed to what the platform actually
 * posts to today. The admin UI can add user accounts later.
 *
 * `system_key` is the stable handle the posting service uses to
 * resolve "the sales income account" — the operator can rename the
 * row freely, but the system_key sticks.
 */
const DEFAULT_CHART = [
  // ── Assets ──
  { code: '1100', name: 'Cash at Bank', type: 'asset', system_key: 'cash_at_bank' },
  { code: '1110', name: 'Stripe Clearing', type: 'asset', system_key: 'stripe_clearing' },
  { code: '1200', name: 'Accounts Receivable', type: 'asset', system_key: 'accounts_receivable' },
  { code: '1300', name: 'Inventory Asset', type: 'asset', system_key: 'inventory' },

  // ── Liabilities ──
  // Accounts Payable — what we owe suppliers for received goods (PO
  // receipts, Jira 8.5) and unpaid bills. Cleared when the bill is paid.
  { code: '2100', name: 'Accounts Payable', type: 'liability', system_key: 'accounts_payable' },
  // PAYG Withholding Payable — tax we withheld from staff wages and
  // owe to the ATO.
  {
    code: '2200',
    name: 'PAYG Withholding Payable',
    type: 'liability',
    system_key: 'payg_withholding_payable',
  },
  // Superannuation Payable — employer SG owed to the staff's super
  // fund. Sits as a liability until the quarterly clearing run pays
  // it out.
  { code: '2210', name: 'Superannuation Payable', type: 'liability', system_key: 'super_payable' },
  // Wages Payable — net wages owed to staff once a pay run is processed,
  // cleared to Bank when it's marked paid (Jira 9.3 / 9.4).
  { code: '2220', name: 'Wages Payable', type: 'liability', system_key: 'wages_payable' },
  // Tips Payable — gratuities taken at POS, owed to staff until paid out.
  { code: '2250', name: 'Tips Payable', type: 'liability', system_key: 'tips_payable' },
  { code: '2300', name: 'GST Collected', type: 'liability', system_key: 'gst_collected' },
  // GST Paid (input tax credits) — what we can claim back on BAS for
  // GST paid on business expenses. Sits as a debit-balance liability;
  // BAS nets it against GST Collected.
  { code: '2310', name: 'GST Paid (Input Credits)', type: 'liability', system_key: 'gst_paid' },

  // ── Income ──
  { code: '4000', name: 'Sales Income', type: 'income', system_key: 'sales_income' },
  { code: '4100', name: 'Shipping Income', type: 'income', system_key: 'shipping_income' },

  // ── Expense ──
  { code: '5000', name: 'Cost of Goods Sold', type: 'expense', system_key: 'cogs' },
  // Catch-all operating expense bucket. Real charts split into
  // Rent / Utilities / Marketing / etc., but the posting service
  // only needs ONE expense target by default — the operator can
  // override per-line via the expense.account_id field.
  { code: '5100', name: 'Operating Expenses', type: 'expense', system_key: 'operating_expenses' },
  { code: '5200', name: 'Wages & Salaries', type: 'expense', system_key: 'wages_expense' },
  { code: '5210', name: 'Superannuation Expense', type: 'expense', system_key: 'super_expense' },
];

/**
 * Ensure the workspace has a default chart of accounts. Returns a map
 * of `system_key → Account` for every system_key in DEFAULT_CHART. Safe
 * to call repeatedly — only missing rows are inserted.
 *
 * Lazy-seed pattern: called by the posting service before its first
 * journal post for a workspace. Cheap on the fast path (one indexed
 * SELECT) and self-healing if a workspace was created before this
 * subsystem existed.
 */
export async function ensureDefaultChart(workspaceId, { transaction } = {}) {
  const keys = DEFAULT_CHART.map((a) => a.system_key).filter(Boolean);
  const existing = await Account.findAll({
    where: {
      workspace_id: workspaceId,
      system_key: { [Op.in]: keys },
    },
    transaction,
  });
  const present = new Set(existing.map((a) => a.system_key));
  const toCreate = DEFAULT_CHART.filter((a) => a.system_key && !present.has(a.system_key));

  let created = [];
  if (toCreate.length > 0) {
    created = await Account.bulkCreate(
      toCreate.map((a) => ({
        id: generateId(),
        ...a,
        workspace_id: workspaceId,
        is_active: true,
      })),
      { transaction },
    );
  }

  const all = [...existing, ...created];
  const byKey = new Map();
  for (const acc of all) {
    if (acc.system_key) byKey.set(acc.system_key, acc);
  }
  return byKey;
}

/**
 * Look up a single system account. Throws if missing — caller should
 * `ensureDefaultChart` first when the account might not exist yet.
 */
export async function resolveSystemAccount(workspaceId, system_key, { transaction } = {}) {
  const acc = await Account.findOne({
    where: { workspace_id: workspaceId, system_key },
    transaction,
  });
  if (!acc) {
    const err = new Error(`Missing system account: ${system_key}`);
    err.code = 'system_account_missing';
    throw err;
  }
  return acc;
}

export const DEFAULT_CHART_KEYS = DEFAULT_CHART.map((a) => a.system_key).filter(Boolean);
