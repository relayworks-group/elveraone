import { UniqueConstraintError } from 'sequelize';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { logger } from '../../lib/logger.js';
import { ensureDefaultChart } from './chart.js';

const { Journal, JournalEntry, StoreSettings } = db;

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

/**
 * Decompose a GST-inclusive amount into (ex-GST income, GST collected).
 * AU GST is 10% inclusive → GST = amount / 11.
 *
 * Returned numbers are 2dp rounded so the journal balance is exact.
 * When `gstRegistered` is false the GST half is zero and the full
 * amount goes to the income column.
 */
function splitInclusive(amount, gstRegistered, taxRate = 10) {
  const a = round2(amount);
  if (!gstRegistered || a === 0) return { ex_gst: a, gst: 0 };
  const rate = Number(taxRate) || 10;
  const gst = round2(a * (rate / (100 + rate)));
  return { ex_gst: round2(a - gst), gst };
}

/**
 * Post the journal for a completed order sale.
 *
 *   DR  Stripe Clearing      total
 *   CR  Sales Income         line subtotal after discount, ex-GST
 *   CR  Shipping Income      shipping, ex-GST
 *   CR  GST Collected        embedded GST (sales + shipping)
 *   DR  COGS                 sum(cost_snapshot * qty)
 *   CR  Inventory            sum(cost_snapshot * qty)
 *
 * Idempotency: the journals UNIQUE index on
 * `(workspace_id, source_type='order', source_id=order.id)` raises
 * `UniqueConstraintError` on a replay. We catch it and return the
 * existing journal id without re-posting any entries.
 *
 * Must be called inside a Sequelize transaction (the caller passes it
 * in via `opts.transaction` so the post is atomic with the order's
 * status flip).
 *
 * The COGS pair is omitted when total cost is zero — e.g. a product
 * without `cost_price` set, or pre-cutover orders missing the
 * `cost_price_snapshot` column. We log so the operator can post a
 * manual COGS adjustment if needed.
 */
export async function postOrderSale(order, items, { transaction } = {}) {
  const workspaceId = order.workspace_id;

  const settings = await StoreSettings.findOne({
    where: { workspace_id: workspaceId },
    transaction,
  });
  const gstRegistered = !!settings?.gst_registered;

  const accounts = await ensureDefaultChart(workspaceId, { transaction });
  const must = (k) => {
    const acc = accounts.get(k);
    if (!acc) {
      const err = new Error(`Missing system account: ${k}`);
      err.code = 'system_account_missing';
      throw err;
    }
    return acc;
  };

  const stripeClearing = must('stripe_clearing');
  const salesIncome = must('sales_income');
  const shippingIncome = must('shipping_income');
  const gstCollected = must('gst_collected');
  const cogs = must('cogs');
  const inventory = must('inventory');

  // ── Decompose the customer-facing totals ──
  // `discount_amount` reduces sales (we book net sales, AU-conventional).
  const linesNetOfDiscount = round2(Number(order.subtotal) - Number(order.discount_amount || 0));
  const shippingInclusive = round2(Number(order.shipping_amount || 0));
  const totalInclusive = round2(Number(order.total));

  const sales = splitInclusive(linesNetOfDiscount, gstRegistered);
  const ship = splitInclusive(shippingInclusive, gstRegistered);
  const totalGst = round2(sales.gst + ship.gst);

  // The order's tax_amount column was computed on the inclusive grand
  // total at checkout. The journal-split GST should equal it modulo a
  // 1-cent rounding drift; warn loudly if it's further off so we catch
  // a math bug early.
  if (Math.abs(totalGst - Number(order.tax_amount || 0)) > 0.02) {
    logger.warn(
      { orderId: order.id, journalGst: totalGst, orderTaxAmount: Number(order.tax_amount) },
      'posting: GST drift between journal split and order.tax_amount',
    );
  }

  // ── COGS ──
  let cogsTotal = 0;
  let missingCostCount = 0;
  for (const it of items) {
    const cost = Number(it.cost_price_snapshot);
    const qty = Number(it.qty) || 0;
    if (Number.isFinite(cost) && cost > 0) {
      cogsTotal += cost * qty;
    } else if (it.product_id) {
      missingCostCount += 1;
    }
  }
  cogsTotal = round2(cogsTotal);
  if (missingCostCount > 0) {
    logger.info(
      { orderId: order.id, missingCostCount },
      'posting: COGS skipped lines (no cost_price snapshot)',
    );
  }

  // ── Compose the journal ──
  const today = new Date().toISOString().slice(0, 10);
  let journal;
  try {
    journal = await Journal.create(
      {
        workspace_id: workspaceId,
        date: today,
        memo: `Sale — Order ${order.id}`,
        source_type: 'order',
        source_id: order.id,
        posted_by_user_id: null,
      },
      { transaction },
    );
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      // Already posted — return the existing journal so the caller can
      // log/observe but no double-posting happens.
      const existing = await Journal.findOne({
        where: { workspace_id: workspaceId, source_type: 'order', source_id: order.id },
        transaction,
      });
      return { journal: existing, replayed: true };
    }
    throw err;
  }

  // ── Entries ──
  const lines = [];
  // Stripe Clearing receives the full inclusive total.
  if (totalInclusive > 0) {
    lines.push({
      account_id: stripeClearing.id,
      debit: totalInclusive,
      description: `Order ${order.id}`,
    });
  }
  // Sales (ex-GST).
  if (sales.ex_gst > 0) {
    lines.push({ account_id: salesIncome.id, credit: sales.ex_gst, description: 'Sales (net of discount)' });
  }
  // Shipping (ex-GST).
  if (ship.ex_gst > 0) {
    lines.push({ account_id: shippingIncome.id, credit: ship.ex_gst, description: 'Shipping' });
  }
  // GST collected (sales + shipping).
  if (totalGst > 0) {
    lines.push({ account_id: gstCollected.id, credit: totalGst, description: 'GST 10%' });
  }
  // COGS / Inventory pair.
  if (cogsTotal > 0) {
    lines.push({ account_id: cogs.id, debit: cogsTotal, description: 'Cost of goods sold' });
    lines.push({ account_id: inventory.id, credit: cogsTotal, description: 'Inventory consumed' });
  }

  // Balance check before insert — a math bug here is much easier to
  // diagnose than a partially-written unbalanced journal.
  const debitSum = round2(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const creditSum = round2(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (debitSum !== creditSum) {
    const err = new Error(
      `posting: journal does not balance for order ${order.id} (DR ${debitSum} vs CR ${creditSum})`,
    );
    err.code = 'journal_unbalanced';
    throw err;
  }

  // bulkCreate skips the model's beforeCreate hook — mint ids in the
  // map so MySQL doesn't reject NOT NULL `id`.
  await JournalEntry.bulkCreate(
    lines.map((l) => ({
      id: generateId(),
      workspace_id: workspaceId,
      journal_id: journal.id,
      account_id: l.account_id,
      debit: round2(l.debit || 0),
      credit: round2(l.credit || 0),
      description: l.description || null,
    })),
    { transaction },
  );

  return { journal, replayed: false };
}
