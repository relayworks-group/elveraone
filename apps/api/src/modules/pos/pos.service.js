import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { logger } from '../../lib/logger.js';
import { generateId } from '../../lib/ids.js';
import { computeLine, computeTotals, mintInvoiceNumber } from '../invoice/invoice.service.js';
import { customerService } from '../customer/customer.service.js';
import { postInvoiceSale, postInvoicePayment } from '../accounting/invoice-payment-posting.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { writeJournal } from '../accounting/posting/index.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildPosReceiptEmail } from '../../emails/pos-receipt.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const {
  Product,
  ProductVariation,
  Order,
  OrderItem,
  Invoice,
  InvoiceItem,
  InvoicePayment,
  Customer,
  BusinessSettings,
  Workspace,
} = db;

// Card takings clear through the Stripe/Tyro clearing account; cash lands
// straight in the bank. Both are asset accounts in the default chart.
const BANK_BY_METHOD = { cash: 'cash_at_bank', card: 'stripe_clearing' };

// Walk-in sale sentinel — Order.contact_email is NOT NULL, but an anonymous
// counter sale has no customer. Kept obviously-internal so it never looks
// like a real address in reports.
const WALKIN_EMAIL = 'walk-in@pos.local';
const WALKIN_NAME = 'Walk-in customer';

function project(order, invoice, payment, receipt = null) {
  const o = order.toJSON ? order.toJSON() : order;
  const inv = invoice.toJSON ? invoice.toJSON() : invoice;
  return {
    // Where the "payment approved" receipt went, so the register can confirm
    // it on screen. null when there was no address to send to.
    receipt_email: receipt,
    order: {
      id: o.id,
      channel: o.channel,
      status: o.status,
      subtotal: Number(o.subtotal),
      tax_amount: Number(o.tax_amount),
      tip_amount: Number(o.tip_amount || 0),
      total: Number(o.total),
      paid_at: o.paid_at,
      created_at: o.created_at ?? o.createdAt,
    },
    invoice: {
      id: inv.id,
      invoice_number: inv.invoice_number,
      status: inv.status,
      subtotal: Number(inv.subtotal),
      gst_total: Number(inv.gst_total),
      total: Number(inv.total),
      paid_amount: Number(inv.paid_amount),
    },
    payment: payment
      ? { id: payment.id, method: payment.payment_method, amount: Number(payment.amount) }
      : null,
  };
}

// Resolve every cart line to a trusted, priced line. Product lines price from
// the DB (client price ignored); ad-hoc lines carry the operator's price.
async function resolveLines(workspaceId, lines) {
  const productIds = lines.map((l) => l.product_id).filter(Boolean);
  const variationIds = lines.map((l) => l.variation_id).filter(Boolean);

  const products = productIds.length
    ? await Product.findAll({
        where: { workspace_id: workspaceId, visible_pos: true, id: { [Op.in]: productIds } },
      })
    : [];
  const productById = new Map(products.map((p) => [p.id, p]));

  const variations = variationIds.length
    ? await ProductVariation.findAll({
        where: { workspace_id: workspaceId, is_active: true, id: { [Op.in]: variationIds } },
      })
    : [];
  const variationById = new Map(variations.map((v) => [v.id, v]));

  return lines.map((l) => {
    const qty = Number(l.quantity);
    // ── Ad-hoc counter item ──
    if (!l.product_id) {
      return {
        product: null,
        variation: null,
        product_id: null,
        variation_id: null,
        product_name: l.name,
        product_sku: null,
        unit_price: Number(l.unit_price),
        qty,
        line_total: Math.round(Number(l.unit_price) * qty * 100) / 100,
      };
    }
    // ── Catalogue product ──
    const p = productById.get(l.product_id);
    if (!p) {
      throw new ValidationError('One or more products are unavailable for POS', {
        reason: 'product_unavailable',
        product_ids: [l.product_id],
      });
    }
    let v = null;
    if (l.variation_id) {
      v = variationById.get(l.variation_id);
      // A variation must belong to the product on the same line — else a
      // crafted payload could ring up product A at product B's price.
      if (!v || v.product_id !== p.id) {
        throw new ValidationError('One or more product variations are unavailable', {
          reason: 'product_unavailable',
          product_ids: [l.product_id],
        });
      }
    }
    const priced = v || p;
    const regular = Number(priced.price) || 0;
    const sale = priced.sale_price != null ? Number(priced.sale_price) : null;
    const unit_price = sale != null && sale > 0 && sale < regular ? sale : regular;
    return {
      product: p,
      variation: v,
      product_id: p.id,
      variation_id: v?.id || null,
      product_name: v ? `${p.name} — ${v.name}` : p.name,
      product_sku: v?.sku || p.sku || null,
      image_url: v?.image_url || p.image_url || (Array.isArray(p.images) ? p.images[0] : null) || null,
      unit_price,
      qty,
      line_total: Math.round(unit_price * qty * 100) / 100,
    };
  });
}

export const posService = {
  /**
   * Ring up a POS sale: creates an Order + a paid Invoice + the sale and
   * payment journals, atomically. POS prices are GST-inclusive. Idempotent
   * on (workspace_id, idempotency_key) — a retried request returns the
   * original sale instead of double-charging.
   *
   * @param {string} workspaceId
   * @param {object} body  validated PosSaleCreateSchema
   * @param {{ idempotencyKey: string, userId: string }} ctx
   */
  async createSale(workspaceId, body, { idempotencyKey, userId }) {
    // Idempotency belt-and-braces on top of the middleware: if an order with
    // this key already exists, return its sale rather than ring up again.
    const existingOrder = await Order.findOne({
      where: { workspace_id: workspaceId, idempotency_key: idempotencyKey },
    });
    if (existingOrder) {
      const inv = await Invoice.findOne({
        where: { workspace_id: workspaceId, order_id: existingOrder.id },
      });
      const pay = inv
        ? await InvoicePayment.findOne({ where: { workspace_id: workspaceId, invoice_id: inv.id } })
        : null;
      return project(existingOrder, inv || existingOrder, pay);
    }

    const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
    const gstRegistered = settings?.is_gst_registered !== false;

    const resolved = await resolveLines(workspaceId, body.lines);

    // Attach a customer if one was chosen — used for the invoice + order
    // contact and for CRM order history (linked by email).
    let customer = null;
    if (body.customer_id) {
      customer = await Customer.findOne({
        where: { id: body.customer_id, workspace_id: workspaceId },
      });
      if (!customer) throw new ValidationError('customer_id does not reference a customer in this workspace');
    }

    // Invoice lines are the single source of truth for the sale's GST split:
    // POS prices include GST, so each line is inclusive-mode. computeLine
    // backs the GST out; computeTotals sums to { subtotal(ex), gst_total, total }.
    const lineInputs = resolved.map((ln) => ({
      product_id: ln.product_id,
      sku: ln.product_sku,
      description: ln.product_name,
      quantity: ln.qty,
      rate: ln.unit_price,
      gst_status: gstRegistered ? 'gst' : 'gst_free',
      gst_mode: 'inclusive',
    }));
    const invoiceLines = lineInputs.map((li, i) => computeLine(li, i));
    const totals = computeTotals(invoiceLines);
    if (totals.total <= 0) {
      throw new ValidationError('A POS sale must total more than zero');
    }

    const bankKey = BANK_BY_METHOD[body.payment_method];
    const tip = round2(body.tip_amount || 0);
    const invoiceNumber = await mintInvoiceNumber(workspaceId);
    const today = new Date().toISOString().slice(0, 10);

    const result = await sequelize.transaction(async (t) => {
      // Seed the default chart (idempotent) and resolve the settlement
      // account inside the transaction, so the accounts and the journals
      // that reference them are created atomically.
      const chart = await ensureDefaultChart(workspaceId, { transaction: t });
      const bank = chart.get(bankKey);
      if (!bank) {
        const err = new Error(`Missing system account: ${bankKey}`);
        err.code = 'system_account_missing';
        throw err;
      }

      // 1. Atomic stock decrement for tracked product lines. The WHERE
      //    stock_quantity >= qty guard makes oversell impossible under
      //    concurrency; affected===0 means someone else took the last unit.
      for (const ln of resolved) {
        if (!ln.product || !ln.product.track_inventory) continue;
        const usesVariationStock = ln.variation && ln.variation.stock_quantity != null;
        const Model = usesVariationStock ? ProductVariation : Product;
        const id = usesVariationStock ? ln.variation_id : ln.product_id;
        const [affected] = await Model.update(
          { stock_quantity: sequelize.literal(`stock_quantity - ${Number(ln.qty)}`) },
          { where: { id, workspace_id: workspaceId, stock_quantity: { [Op.gte]: ln.qty } }, transaction: t },
        );
        if (affected === 0) {
          throw new ValidationError('One or more products are out of stock', {
            reason: 'out_of_stock',
            product_ids: [ln.product_id],
          });
        }
      }

      // 2. Order (the sales/inventory record). GST-inclusive convention:
      //    subtotal == total (no discount/shipping at the counter).
      const order = await Order.create(
        {
          workspace_id: workspaceId,
          status: 'paid',
          channel: 'pos',
          contact_email: customer?.email || WALKIN_EMAIL,
          contact_name: customer?.name || null,
          shipping_address: {},
          subtotal: totals.total,
          discount_amount: 0,
          shipping_amount: 0,
          tax_amount: totals.gst_total,
          total: totals.total,
          tip_amount: tip,
          currency: 'AUD',
          idempotency_key: idempotencyKey,
          paid_at: new Date(),
        },
        { transaction: t },
      );
      await OrderItem.bulkCreate(
        resolved.map((ln) => ({
          workspace_id: workspaceId,
          order_id: order.id,
          product_id: ln.product_id,
          variation_id: ln.variation_id,
          product_name: ln.product_name,
          product_sku: ln.product_sku,
          image_url: ln.image_url || null,
          qty: ln.qty,
          unit_price: ln.unit_price,
          cost_price_snapshot: null, // POS COGS is out of scope until PO-sourced costing (8.5)
          line_total: ln.line_total,
        })),
        { transaction: t, individualHooks: true },
      );

      // 3. Invoice (the tax receipt) — issued and paid in full immediately.
      const invoice = await Invoice.create(
        {
          workspace_id: workspaceId,
          order_id: order.id,
          invoice_number: invoiceNumber,
          customer_name: customer?.name || WALKIN_NAME,
          customer_email: customer?.email || null,
          issue_date: today,
          status: 'paid',
          subtotal: totals.subtotal,
          gst_total: totals.gst_total,
          total: totals.total,
          paid_amount: totals.total,
          bank_account_id: bank.id,
        },
        { transaction: t },
      );
      await InvoiceItem.bulkCreate(
        invoiceLines.map((l) => ({
          id: l.id,
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          position: l.position,
          product_id: l.product_id,
          sku: l.sku,
          description: l.description,
          quantity: l.quantity,
          rate: l.rate,
          amount: l.amount,
          gst_status: l.gst_status,
          gst_mode: l.gst_mode,
          gst_amount: l.gst_amount,
        })),
        { transaction: t },
      );

      // 4. Accounting. On accrual, postInvoiceSale books AR→Sales/GST and
      //    postInvoicePayment settles AR→bank; on cash basis the sale post
      //    is skipped and the payment post recognises income at the bank.
      //    Both are idempotent on (workspace, source_type, source_id).
      await postInvoiceSale(invoice, { transaction: t });
      const payment = await InvoicePayment.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          amount: totals.total,
          payment_date: today,
          bank_account_id: bank.id,
          payment_method: body.payment_method,
          reference: body.terminal || null,
          recorded_by_user_id: userId || null,
        },
        { transaction: t },
      );
      const { journal } = await postInvoicePayment(payment, invoice, { transaction: t });
      await payment.update({ journal_id: journal?.id || null }, { transaction: t });

      // Gratuity is booked separately as a liability owed to staff (GST-free),
      // so it never touches revenue/GST. The customer paid total + tip.
      if (tip > 0) {
        const tipsAccount = chart.get('tips_payable');
        await writeJournal(
          workspaceId,
          {
            date: today,
            memo: `POS tip — invoice ${invoice.invoice_number}`,
            sourceType: 'manual',
            sourceId: generateId(),
            lines: [
              { account_id: bank.id, debit: tip, description: 'Tip received' },
              { account_id: tipsAccount.id, credit: tip, description: 'Tip payable to staff' },
            ],
            userId,
          },
          { transaction: t },
        );
      }

      return { order, invoice, payment };
    });

    // Post-commit: refresh the customer's cached lifetime stats (total_spent,
    // orders_count, last_order_at) — a POS order is born `paid`, so it counts
    // immediately. Mirrors the Stripe order-paid webhook. Own try/catch: a
    // stats-cache miss must never fail a completed sale. Walk-ins have no
    // customer, so there is nothing to refresh.
    if (customer?.email) {
      try {
        await customerService.recomputeStatsByEmail(workspaceId, customer.email);
      } catch (err) {
        logger.error(
          { err, workspaceId, orderId: result.order.id },
          'POS sale completed but customer stats recompute failed',
        );
      }
    }

    // Post-commit: "payment approved" receipt. Outside the transaction because
    // it's external I/O — the money has changed hands and a mail glitch must
    // never roll back or fail a completed sale. Skipped for walk-ins with no
    // address, and for idempotent replays (which return above, already sent).
    let receiptSentTo = null;
    const receiptTo = body.receipt_email || customer?.email || null;
    if (receiptTo && receiptTo !== WALKIN_EMAIL) {
      try {
        // A workspace that hasn't filled in its business profile still has a
        // name — better on a receipt than a generic placeholder.
        const storeName =
          settings?.business_name || (await Workspace.findByPk(workspaceId))?.name || null;
        const email = buildPosReceiptEmail({
          sale: {
            invoice_number: result.invoice.invoice_number,
            date: result.order.paid_at,
            subtotal: totals.subtotal,
            gst_total: totals.gst_total,
            tip,
            total: totals.total,
            payment_method: body.payment_method,
            terminal: body.terminal || null,
            customer_name: customer?.name || null,
          },
          items: resolved.map((ln) => ({
            name: ln.product_name,
            sku: ln.product_sku,
            qty: ln.qty,
            line_total: ln.line_total,
          })),
          store: { name: storeName, email: settings?.business_email || null, abn: settings?.abn || null },
        });
        await sendEmail({
          to: receiptTo,
          subject: email.subject,
          html: email.html,
          text: email.text,
          // Receipts skip click-tracking proxies — keeps bounce paths simple
          // and avoids breaking if the branded link domain misprovisions.
          trackClicks: false,
        });
        receiptSentTo = receiptTo;
      } catch (err) {
        logger.error(
          { err, workspaceId, orderId: result.order.id, to: receiptTo },
          'POS sale completed but the receipt email failed',
        );
      }
    }

    logger.info(
      { workspaceId, orderId: result.order.id, invoiceId: result.invoice.id, method: body.payment_method },
      'POS sale completed',
    );
    return project(result.order, result.invoice, result.payment, receiptSentTo);
  },

  // Read-back for the receipt view / tests.
  async getSale(workspaceId, orderId) {
    const order = await Order.findOne({
      where: { id: orderId, workspace_id: workspaceId, channel: 'pos' },
    });
    if (!order) throw new NotFoundError('POS sale');
    const invoice = await Invoice.findOne({ where: { workspace_id: workspaceId, order_id: order.id } });
    const payment = invoice
      ? await InvoicePayment.findOne({ where: { workspace_id: workspaceId, invoice_id: invoice.id } })
      : null;
    return project(order, invoice || order, payment);
  },

  // Sales history for the POS Sales tab. Cursor-paginated over POS orders,
  // with each sale's lines, receipt number, payment method and totals joined
  // in a single batched pass per page.
  async listSales(workspaceId, { q, method, status, cursor, limit = 50 } = {}) {
    const where = { workspace_id: workspaceId, channel: 'pos' };
    const and = [];
    if (status) where.status = status;
    if (q) {
      where[Op.or] = [{ id: { [Op.like]: `%${q}%` } }, { contact_name: { [Op.like]: `%${q}%` } }];
    }
    if (cursor) {
      const [ms, lastId] = decodeSaleCursor(cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const orders = await Order.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = orders.length > limit;
    const page = hasMore ? orders.slice(0, limit) : orders;
    const orderIds = page.map((o) => o.id);

    const [items, invoices] = orderIds.length
      ? await Promise.all([
          OrderItem.findAll({ where: { workspace_id: workspaceId, order_id: { [Op.in]: orderIds } } }),
          Invoice.findAll({ where: { workspace_id: workspaceId, order_id: { [Op.in]: orderIds } } }),
        ])
      : [[], []];
    const invByOrder = new Map(invoices.map((i) => [i.order_id, i]));
    const invoiceIds = invoices.map((i) => i.id);
    const payments = invoiceIds.length
      ? await InvoicePayment.findAll({
          where: { workspace_id: workspaceId, invoice_id: { [Op.in]: invoiceIds } },
        })
      : [];
    const payByInvoice = new Map(payments.map((p) => [p.invoice_id, p]));
    const itemsByOrder = new Map();
    for (const it of items) {
      const arr = itemsByOrder.get(it.order_id) || [];
      arr.push(it);
      itemsByOrder.set(it.order_id, arr);
    }

    let rows = page.map((o) => {
      const inv = invByOrder.get(o.id) || null;
      const pay = inv ? payByInvoice.get(inv.id) || null : null;
      return projectSaleRow(o, inv, pay, itemsByOrder.get(o.id) || []);
    });
    // Method lives on the payment — filter after the join (the page is small).
    if (method) rows = rows.filter((r) => r.method === method);

    return { data: rows, next_cursor: hasMore ? encodeSaleCursor(page[page.length - 1]) : null };
  },
};

function encodeSaleCursor(order) {
  return `${new Date(order.created_at ?? order.createdAt).getTime()}_${order.id}`;
}
function decodeSaleCursor(cursor) {
  const [ms, id] = String(cursor).split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

function projectSaleRow(order, invoice, payment, items) {
  const o = order.toJSON ? order.toJSON() : order;
  const tip = Number(o.tip_amount || 0);
  const tax = Number(o.tax_amount || 0);
  const goods = Number(o.total || 0);
  return {
    id: o.id,
    number: invoice?.invoice_number || null,
    date: o.paid_at ?? o.created_at ?? o.createdAt,
    status: o.status, // 'paid' | 'refunded'
    method: payment?.payment_method || 'card',
    terminal: payment?.reference || null,
    customer: o.contact_name || null,
    subtotal: round2(goods - tax),
    tax,
    tip,
    total: round2(goods + tip),
    lines: items.map((it) => ({
      name: it.product_name,
      qty: it.qty,
      price: Number(it.unit_price),
    })),
  };
}
