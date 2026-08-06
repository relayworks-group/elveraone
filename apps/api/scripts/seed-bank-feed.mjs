// Seed a bank feed with realistic transactions so the reconcile screen can be
// exercised WITHOUT a Basiq sandbox key (Jira EPIC 6, dev only).
//
// Creates a manual bank account linked to Cash at Bank and inserts a spread of
// AU-shaped statement lines: recurring costs a rule can catch, a couple of
// round amounts that will exactly match open invoices/expenses if any exist,
// and some noise.
//
// Run:
//   cd apps/api && node scripts/seed-bank-feed.mjs [workspaceId]
//
// Idempotent: re-running inserts nothing new (dedup is on external_id), so it
// is safe to run repeatedly while poking at the UI.
import '../src/env.js';
import { db } from '../src/db/models/index.js';
import { sequelize } from '../src/db/connection.js';
import { generateId } from '../src/lib/ids.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';

const { Workspace, BankAccount, ImportedTransaction, Invoice, Expense } = db;

/* eslint-disable no-console -- CLI dev script */

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

const workspaceId = process.argv[2];
const workspace = workspaceId
  ? await Workspace.findByPk(workspaceId)
  : await Workspace.findOne({ order: [['created_at', 'DESC']] });

if (!workspace) {
  console.error('No workspace found. Sign up in the app first, then re-run.');
  process.exit(1);
}
console.log(`Seeding bank feed for "${workspace.name}" (${workspace.id})`);

const chart = await ensureDefaultChart(workspace.id);

// Reuse the feed if it already exists so re-runs stay idempotent.
const [feed] = await BankAccount.findOrCreate({
  where: { workspace_id: workspace.id, name: 'Demo Everyday' },
  defaults: {
    workspace_id: workspace.id,
    chart_account_id: chart.get('cash_at_bank').id,
    name: 'Demo Everyday',
    institution: 'Demo Bank',
    masked_number: '••••4321',
    currency: 'AUD',
    is_active: true,
  },
});

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return d.toISOString().slice(0, 10);
};

// Amounts are SIGNED: positive is money in, negative is money out — the same
// convention the provider mappers normalise to.
const lines = [
  // Recurring money-out. "STRIPE" and "FEE" are what the starter rules catch,
  // so these demonstrate the rules engine end to end.
  { d: 2, amount: -18.5, desc: 'STRIPE FEE AUG', merchant: 'Stripe' },
  { d: 9, amount: -18.5, desc: 'STRIPE FEE JUL', merchant: 'Stripe' },
  { d: 4, amount: -15.0, desc: 'ACCOUNT KEEPING FEE', merchant: 'Demo Bank' },
  { d: 11, amount: -4.5, desc: 'INTERNATIONAL TRANSACTION FEE', merchant: 'Demo Bank' },

  // Everyday costs — the manual coding path.
  { d: 1, amount: -84.5, desc: 'OFFICEWORKS 1234 RICHMOND', merchant: 'Officeworks' },
  { d: 3, amount: -142.9, desc: 'TELSTRA BUSINESS BROADBAND', merchant: 'Telstra' },
  { d: 6, amount: -59.99, desc: 'ADOBE CREATIVE CLOUD', merchant: 'Adobe' },
  { d: 8, amount: -1250.0, desc: 'RENT PAYMENT AUGUST', merchant: null },
  { d: 12, amount: -320.75, desc: 'BUNNINGS WAREHOUSE', merchant: 'Bunnings' },
  { d: 14, amount: -66.0, desc: 'UBER EATS BUSINESS LUNCH', merchant: 'Uber' },

  // Money in.
  { d: 5, amount: 2200.0, desc: 'STRIPE PAYOUT', merchant: 'Stripe' },
  { d: 7, amount: 1650.0, desc: 'ACME PTY LTD INVOICE PAYMENT', merchant: null },
  { d: 10, amount: 12.34, desc: 'INTEREST PAID', merchant: 'Demo Bank' },
  { d: 13, amount: 890.0, desc: 'BUILDCO GROUP EFT', merchant: null },

  // A transfer — a balance-sheet counter, so it must NOT split GST.
  { d: 15, amount: -5000.0, desc: 'TRANSFER TO SAVINGS', merchant: null },
];

// If the workspace has open invoices or unmatched expenses, add lines whose
// amounts match them exactly. That is what makes the picker's "Exact" badge and
// the invoice/expense match paths reachable in a click.
const openInvoices = await Invoice.findAll({
  where: { workspace_id: workspace.id, status: ['approved', 'sent', 'partial', 'overdue'] },
  limit: 2,
});
for (const [i, inv] of openInvoices.entries()) {
  const outstanding = Number(inv.total) - Number(inv.paid_amount || 0);
  if (outstanding > 0) {
    lines.push({
      d: 16 + i,
      amount: Number(outstanding.toFixed(2)),
      desc: `${(inv.customer_name || 'CUSTOMER').toUpperCase()} PAYMENT ${inv.invoice_number || ''}`.trim(),
      merchant: null,
    });
  }
}

const expenses = await Expense.findAll({ where: { workspace_id: workspace.id }, limit: 2 });
for (const [i, exp] of expenses.entries()) {
  lines.push({
    d: 20 + i,
    amount: -Number(Number(exp.total).toFixed(2)),
    desc: `${String(exp.payee).toUpperCase()} PAYMENT`,
    merchant: exp.payee,
  });
}

// Deterministic external ids so a re-run dedups instead of duplicating —
// exactly what the sync path relies on.
const rows = lines.map((l) => ({
  id: generateId(),
  workspace_id: workspace.id,
  bank_account_id: feed.id,
  external_id: `demo-${l.d}-${l.amount}`,
  date: day(l.d),
  description: l.desc,
  merchant_name: l.merchant,
  amount: l.amount,
  status: 'unmatched',
}));

const before = await ImportedTransaction.count({ where: { bank_account_id: feed.id } });
await ImportedTransaction.bulkCreate(rows, { ignoreDuplicates: true });
const after = await ImportedTransaction.count({ where: { bank_account_id: feed.id } });

await feed.update({ last_synced_at: new Date(), current_balance: 8421.55 });

console.log(`Bank account: ${feed.name} (${feed.id})`);
console.log(`Transactions: ${after - before} inserted, ${after} total on this feed`);
if (openInvoices.length) console.log(`Added ${openInvoices.length} line(s) matching open invoices`);
if (expenses.length) console.log(`Added ${expenses.length} line(s) matching existing expenses`);
console.log('\nOpen http://localhost:5173/banking to reconcile.');

await sequelize.close();
