/**
 * Posting service — Jira 7.x acceptance.
 *
 * Asserts the unified posting facade produces correct double-entry
 * journals for every supported domain event AND that replaying any
 * event short-circuits to the existing journal with no second post.
 *
 * Runs against the real MySQL + Redis stack (CLAUDE.md prohibits
 * mocking the DB for accounting tests). Requires:
 *   docker compose -f infra/docker-compose.yml up -d
 *   DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, resetDb } from './helpers.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { postingService } from '../src/modules/accounting/posting/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, BusinessSettings, StoreSettings, Journal, JournalEntry } = db;

let workspaceId;
let userId;

beforeEach(async () => {
  await resetDb();
  userId = generateId();
  await User.create({
    id: userId,
    email: `posting-${Date.now()}@example.com`,
    password_hash: 'unused-in-this-test',
    name: 'Posting Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'Posting Test Co',
    slug: `posting-${Date.now()}`,
    owner_user_id: userId,
  });
});

afterAll(async () => {
  await closeConnections();
});

// ── Helpers ──────────────────────────────────────────────────────

// Sequelize 6's `Model.upsert` builds the upsert instance BEFORE
// running `beforeUpsert`, so a hook that mints the id can't influence
// the actual INSERT. Pass the id explicitly. On UPDATE-path runs the
// supplied id is ignored (Sequelize matches on the unique workspace_id
// constraint), so it's safe to mint a fresh one every call.
async function setBusinessSettings({ basis = 'accrual', gst = true } = {}) {
  await BusinessSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    business_name: 'Test Co',
    accounting_basis: basis,
    is_gst_registered: gst,
  });
}
async function setStoreGstFlag(flag) {
  await StoreSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    gst_registered: flag,
  });
}

async function chart() {
  return ensureDefaultChart(workspaceId);
}

async function readJournalLines(journalId) {
  const rows = await JournalEntry.findAll({
    where: { journal_id: journalId },
    raw: true,
  });
  return rows.map((r) => ({
    account_id: r.account_id,
    debit: Number(r.debit),
    credit: Number(r.credit),
    description: r.description,
  }));
}

function totals(lines) {
  return lines.reduce(
    (acc, l) => ({
      debit: Math.round((acc.debit + (l.debit || 0)) * 100) / 100,
      credit: Math.round((acc.credit + (l.credit || 0)) * 100) / 100,
    }),
    { debit: 0, credit: 0 },
  );
}

// Tiny sum-by-account helper so test assertions read like the journal
// they're describing.
function totalByAccount(lines, accountId) {
  let dr = 0,
    cr = 0;
  for (const l of lines) {
    if (l.account_id === accountId) {
      dr += l.debit || 0;
      cr += l.credit || 0;
    }
  }
  return { dr: Math.round(dr * 100) / 100, cr: Math.round(cr * 100) / 100 };
}

// ── 1. Sale completed ───────────────────────────────────────────
describe('postingService — sale_completed', () => {
  test('GST-registered: splits inclusive total into ex-GST sales + 10% GST and DRs Stripe Clearing', async () => {
    await setStoreGstFlag(true);
    const acc = await chart();

    const orderId = generateId();
    const event = {
      type: 'sale_completed',
      order: {
        id: orderId,
        workspace_id: workspaceId,
        subtotal: '110.00',
        discount_amount: '0',
        shipping_amount: '11.00',
        tax_amount: '11.00',
        total: '121.00',
      },
      items: [{ product_id: generateId(), qty: 1, cost_price_snapshot: '40.00' }],
    };

    const { journal, replayed } = await postingService.postInTransaction(event);
    expect(replayed).toBe(false);
    const lines = await readJournalLines(journal.id);

    // Balanced.
    expect(totals(lines).debit).toBe(totals(lines).credit);
    // DR Stripe Clearing = 121.
    expect(totalByAccount(lines, acc.get('stripe_clearing').id).dr).toBe(121);
    // CR Sales Income = 100 (110 inclusive less 10 GST).
    expect(totalByAccount(lines, acc.get('sales_income').id).cr).toBe(100);
    // CR Shipping Income = 10 (11 inclusive less 1 GST).
    expect(totalByAccount(lines, acc.get('shipping_income').id).cr).toBe(10);
    // CR GST Collected = 11.
    expect(totalByAccount(lines, acc.get('gst_collected').id).cr).toBe(11);
    // DR COGS = 40, CR Inventory = 40.
    expect(totalByAccount(lines, acc.get('cogs').id).dr).toBe(40);
    expect(totalByAccount(lines, acc.get('inventory').id).cr).toBe(40);
  });

  test('Not GST-registered: full total goes to Sales/Shipping, no GST line', async () => {
    await setStoreGstFlag(false);
    const acc = await chart();

    const event = {
      type: 'sale_completed',
      order: {
        id: generateId(),
        workspace_id: workspaceId,
        subtotal: '100',
        discount_amount: '0',
        shipping_amount: '0',
        tax_amount: '0',
        total: '100',
      },
      items: [],
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);
    expect(totalByAccount(lines, acc.get('sales_income').id).cr).toBe(100);
    expect(totalByAccount(lines, acc.get('gst_collected').id).cr).toBe(0);
  });

  test('Replay: posting the same sale twice returns the same journal with replayed=true', async () => {
    await setStoreGstFlag(true);
    const event = {
      type: 'sale_completed',
      order: {
        id: generateId(),
        workspace_id: workspaceId,
        subtotal: '100',
        discount_amount: '0',
        shipping_amount: '0',
        tax_amount: '9.09',
        total: '100',
      },
      items: [],
    };
    const first = await postingService.postInTransaction(event);
    const second = await postingService.postInTransaction(event);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.journal.id).toBe(first.journal.id);

    const all = await Journal.count({
      where: { workspace_id: workspaceId, source_type: 'order', source_id: event.order.id },
    });
    expect(all).toBe(1);
  });
});

// ── 2. Invoice paid ─────────────────────────────────────────────
describe('postingService — invoice_paid', () => {
  test('Accrual basis: DR Bank / CR Accounts Receivable', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const acc = await chart();

    const paymentId = generateId();
    const event = {
      type: 'invoice_paid',
      payment: {
        id: paymentId,
        workspace_id: workspaceId,
        amount: '1320.00',
        payment_date: '2026-06-11',
        bank_account_id: acc.get('cash_at_bank').id,
        recorded_by_user_id: userId,
      },
      invoice: {
        id: generateId(),
        invoice_number: 'INV-0001',
        total: '1320.00',
        gst_total: '120.00',
      },
    };
    const { journal, replayed } = await postingService.postInTransaction(event);
    expect(replayed).toBe(false);
    const lines = await readJournalLines(journal.id);

    expect(totals(lines).debit).toBe(totals(lines).credit);
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).dr).toBe(1320);
    expect(totalByAccount(lines, acc.get('accounts_receivable').id).cr).toBe(1320);
    // Accrual: no income / GST recognition at payment time.
    expect(totalByAccount(lines, acc.get('sales_income').id).cr).toBe(0);
    expect(totalByAccount(lines, acc.get('gst_collected').id).cr).toBe(0);
  });

  test('Cash basis: DR Bank / CR Sales+GST with proportional GST split', async () => {
    await setBusinessSettings({ basis: 'cash', gst: true });
    const acc = await chart();

    // $1320 invoice with $120 GST → partial payment of $400.
    // GST ratio = 120/1320 ≈ 0.0909 → on $400 ≈ $36.36 GST / $363.64 sales.
    const event = {
      type: 'invoice_paid',
      payment: {
        id: generateId(),
        workspace_id: workspaceId,
        amount: '400.00',
        payment_date: '2026-06-11',
        bank_account_id: acc.get('cash_at_bank').id,
      },
      invoice: {
        id: generateId(),
        invoice_number: 'INV-0002',
        total: '1320.00',
        gst_total: '120.00',
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);

    expect(totals(lines).debit).toBe(totals(lines).credit);
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).dr).toBe(400);
    expect(totalByAccount(lines, acc.get('gst_collected').id).cr).toBe(36.36);
    expect(totalByAccount(lines, acc.get('sales_income').id).cr).toBe(363.64);
    // Cash: AR is not touched on payment.
    expect(totalByAccount(lines, acc.get('accounts_receivable').id).cr).toBe(0);
  });

  test('Cash basis + not GST registered: full amount → Sales, no GST line', async () => {
    await setBusinessSettings({ basis: 'cash', gst: false });
    const acc = await chart();

    const event = {
      type: 'invoice_paid',
      payment: {
        id: generateId(),
        workspace_id: workspaceId,
        amount: '500',
        payment_date: '2026-06-11',
        bank_account_id: acc.get('cash_at_bank').id,
      },
      invoice: { id: generateId(), invoice_number: 'INV-0003', total: '500', gst_total: '0' },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);
    expect(totalByAccount(lines, acc.get('sales_income').id).cr).toBe(500);
    expect(totalByAccount(lines, acc.get('gst_collected').id).cr).toBe(0);
  });

  test('Replay: same payment posted twice → one journal, replayed=true on the second call', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const acc = await chart();
    const event = {
      type: 'invoice_paid',
      payment: {
        id: generateId(),
        workspace_id: workspaceId,
        amount: '100',
        payment_date: '2026-06-11',
        bank_account_id: acc.get('cash_at_bank').id,
      },
      invoice: { id: generateId(), invoice_number: 'INV-X', total: '100', gst_total: '9.09' },
    };
    const a = await postingService.postInTransaction(event);
    const b = await postingService.postInTransaction(event);
    expect(b.journal.id).toBe(a.journal.id);
    expect(b.replayed).toBe(true);

    const count = await Journal.count({
      where: { workspace_id: workspaceId, source_type: 'invoice_payment', source_id: event.payment.id },
    });
    expect(count).toBe(1);
  });
});

// ── 3. Expense recorded ──────────────────────────────────────────
describe('postingService — expense_recorded', () => {
  test('GST-registered: splits inclusive expense into ex-GST + 10% input credit', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const acc = await chart();

    const event = {
      type: 'expense_recorded',
      expense: {
        id: generateId(),
        workspace_id: workspaceId,
        date: '2026-06-11',
        total: 110, // $100 ex-GST + $10 GST
        payee: 'Acme Office Supplies',
        memo: 'Pens, paper, the usual.',
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);

    expect(totals(lines).debit).toBe(totals(lines).credit);
    expect(totalByAccount(lines, acc.get('operating_expenses').id).dr).toBe(100);
    expect(totalByAccount(lines, acc.get('gst_paid').id).dr).toBe(10);
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).cr).toBe(110);
  });

  test('Not GST-registered: full inclusive amount → expense bucket, no input credit line', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: false });
    const acc = await chart();

    const event = {
      type: 'expense_recorded',
      expense: {
        id: generateId(),
        workspace_id: workspaceId,
        total: 80,
        payee: 'Mom-and-pop café',
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);

    expect(totalByAccount(lines, acc.get('operating_expenses').id).dr).toBe(80);
    expect(totalByAccount(lines, acc.get('gst_paid').id).dr).toBe(0);
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).cr).toBe(80);
  });

  test('Custom expense account_id routes the DR to that account', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const acc = await chart();
    // Operator's own "Marketing" account.
    const marketing = await db.Account.create({
      id: generateId(),
      workspace_id: workspaceId,
      code: '5300',
      name: 'Marketing',
      type: 'expense',
      is_active: true,
    });

    const event = {
      type: 'expense_recorded',
      expense: {
        id: generateId(),
        workspace_id: workspaceId,
        total: 220,
        account_id: marketing.id,
        payee: 'AdWords',
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);
    expect(totalByAccount(lines, marketing.id).dr).toBe(200);
    expect(totalByAccount(lines, acc.get('operating_expenses').id).dr).toBe(0);
    expect(totalByAccount(lines, acc.get('gst_paid').id).dr).toBe(20);
  });

  test('Replay: same expense id posted twice → one journal', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const event = {
      type: 'expense_recorded',
      expense: { id: generateId(), workspace_id: workspaceId, total: 11, payee: 'X' },
    };
    const a = await postingService.postInTransaction(event);
    const b = await postingService.postInTransaction(event);
    expect(b.replayed).toBe(true);
    expect(b.journal.id).toBe(a.journal.id);
    const c = await Journal.count({
      where: { workspace_id: workspaceId, source_type: 'expense', source_id: event.expense.id },
    });
    expect(c).toBe(1);
  });
});

// ── 4. Payrun processed ─────────────────────────────────────────
describe('postingService — payrun_processed', () => {
  test('Full pay-run: DR Wages + Super; CR PAYG + Super Payable + Bank', async () => {
    await setBusinessSettings({ basis: 'accrual', gst: true });
    const acc = await chart();

    const event = {
      type: 'payrun_processed',
      payrun: {
        id: generateId(),
        workspace_id: workspaceId,
        date: '2026-06-11',
        gross_wages: 5000,
        payg_withheld: 800,
        super_amount: 575, // 11.5% of gross
        memo: 'Fortnight ending 2026-06-11',
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);

    expect(totals(lines).debit).toBe(totals(lines).credit);
    expect(totalByAccount(lines, acc.get('wages_expense').id).dr).toBe(5000);
    expect(totalByAccount(lines, acc.get('super_expense').id).dr).toBe(575);
    expect(totalByAccount(lines, acc.get('payg_withholding_payable').id).cr).toBe(800);
    expect(totalByAccount(lines, acc.get('super_payable').id).cr).toBe(575);
    // Net pay = gross - payg = 4200, hits Bank.
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).cr).toBe(4200);
  });

  test('No super contribution: skips the super pair entirely', async () => {
    const acc = await chart();
    const event = {
      type: 'payrun_processed',
      payrun: {
        id: generateId(),
        workspace_id: workspaceId,
        gross_wages: 1000,
        payg_withheld: 100,
        super_amount: 0,
      },
    };
    const { journal } = await postingService.postInTransaction(event);
    const lines = await readJournalLines(journal.id);
    expect(totalByAccount(lines, acc.get('super_expense').id).dr).toBe(0);
    expect(totalByAccount(lines, acc.get('super_payable').id).cr).toBe(0);
    expect(totalByAccount(lines, acc.get('wages_expense').id).dr).toBe(1000);
    expect(totalByAccount(lines, acc.get('payg_withholding_payable').id).cr).toBe(100);
    expect(totalByAccount(lines, acc.get('cash_at_bank').id).cr).toBe(900);
  });

  test('PAYG exceeding gross is rejected before any write', async () => {
    const event = {
      type: 'payrun_processed',
      payrun: {
        id: generateId(),
        workspace_id: workspaceId,
        gross_wages: 100,
        payg_withheld: 200,
      },
    };
    await expect(postingService.postInTransaction(event)).rejects.toThrow(/exceeds gross/);
    const c = await Journal.count({ where: { workspace_id: workspaceId } });
    expect(c).toBe(0);
  });

  test('Replay: same payrun id posted twice → one journal, second is replayed=true', async () => {
    const event = {
      type: 'payrun_processed',
      payrun: {
        id: generateId(),
        workspace_id: workspaceId,
        gross_wages: 2000,
        payg_withheld: 300,
        super_amount: 230,
      },
    };
    const a = await postingService.postInTransaction(event);
    const b = await postingService.postInTransaction(event);
    expect(b.replayed).toBe(true);
    expect(b.journal.id).toBe(a.journal.id);
    const c = await Journal.count({
      where: { workspace_id: workspaceId, source_type: 'payroll', source_id: event.payrun.id },
    });
    expect(c).toBe(1);
  });
});

// ── 5. Cross-cutting ────────────────────────────────────────────
describe('postingService — facade', () => {
  test('Unknown event type throws a clear error', async () => {
    await expect(postingService.postInTransaction({ type: 'mystery_thing', payload: {} })).rejects.toThrow(
      /unknown event type/,
    );
  });

  test('Atomic write: a downstream failure rolls back the journal', async () => {
    await setStoreGstFlag(true);
    await chart();
    // Wrap the post in a tx and throw AFTER it succeeds to verify the
    // outer caller's rollback also reaps the journal.
    await expect(
      sequelize.transaction(async (t) => {
        await postingService.post(
          {
            type: 'sale_completed',
            order: {
              id: generateId(),
              workspace_id: workspaceId,
              subtotal: '100',
              total: '100',
              shipping_amount: '0',
              discount_amount: '0',
              tax_amount: '0',
            },
            items: [],
          },
          { transaction: t },
        );
        throw new Error('boom');
      }),
    ).rejects.toThrow(/boom/);

    const c = await Journal.count({ where: { workspace_id: workspaceId } });
    expect(c).toBe(0);
  });
});
