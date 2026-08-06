import { UniqueConstraintError } from 'sequelize';
import sharp from 'sharp';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { sendEmail } from '../../integrations/email/index.js';
import { logger } from '../../lib/logger.js';
import { invoiceRepository, encodeCursor } from './invoice.repository.js';
import { renderInvoicePdf } from './pdf/index.js';
import { buildInvoiceSentEmail } from '../../emails/invoice-sent.js';
import { postInvoiceSale, postInvoicePayment } from '../accounting/invoice-payment-posting.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { getStripe } from '../../integrations/stripe/index.js';
import { config } from '../../lib/config.js';

const { Invoice, InvoiceItem, InvoiceEvent, InvoicePayment, Workspace, BusinessSettings } = db;

function detectImageFormat(buffer) {
  if (!buffer || buffer.length < 4) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  return null;
}

async function fetchLogoBuffer(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) {
      logger.warn({ url, status: res.status }, 'invoice PDF: workspace logo fetch failed');
      return null;
    }
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > 4 * 1024 * 1024) {
      logger.warn({ url, cl }, 'invoice PDF: logo too large; skipping');
      return null;
    }
    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (detectImageFormat(buf)) return buf;
    try {
      const png = await sharp(buf).png().toBuffer();
      return png;
    } catch (err) {
      logger.warn(
        { url, length: buf.length, err: err?.message },
        'invoice PDF: could not convert logo to PNG; skipping',
      );
      return null;
    }
  } catch (err) {
    logger.warn({ url, err: err?.message }, 'invoice PDF: logo fetch errored');
    return null;
  }
}

const GST_RATE = 0.1; // AU GST is currently 10% across all relevant codes.
const MINTED_PREFIX = 'INV-';
const MINTED_PAD = 4;

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function computeLine(input, position) {
  const quantity = Number(input.quantity ?? 1);
  const rate = Number(input.rate ?? 0);
  const gstStatus = input.gst_status || 'gst';
  const gstMode = input.gst_mode === 'inclusive' ? 'inclusive' : 'exclusive';
  const gross = round2(quantity * rate);

  // `amount` is always the GST-EXCLUSIVE line total (the subtotal base);
  // `gst_amount` is the GST component. For an inclusive line the rate
  // already contains GST, so back it out — subtotal + gst still equals the
  // gross the customer was quoted.
  let amount;
  let gstAmount;
  if (gstStatus === 'gst') {
    if (gstMode === 'inclusive') {
      amount = round2(gross / (1 + GST_RATE));
      gstAmount = round2(gross - amount);
    } else {
      amount = gross;
      gstAmount = round2(amount * GST_RATE);
    }
  } else {
    amount = gross;
    gstAmount = 0;
  }

  return {
    id: input.id || generateId(),
    position,
    product_id: input.product_id || null,
    sku: input.sku || null,
    description: input.description,
    quantity,
    rate,
    amount,
    gst_status: gstStatus,
    gst_mode: gstMode,
    gst_amount: gstAmount,
  };
}

export function computeTotals(lines) {
  let subtotal = 0;
  let gstTotal = 0;
  for (const l of lines) {
    subtotal += Number(l.amount);
    gstTotal += Number(l.gst_amount);
  }
  subtotal = round2(subtotal);
  gstTotal = round2(gstTotal);
  return { subtotal, gst_total: gstTotal, total: round2(subtotal + gstTotal) };
}

function deriveStatus(requested, paidAmount, total) {
  const base = requested || 'draft';
  if (base === 'draft' || base === 'void') return base;
  if (paidAmount >= total && total > 0) return 'paid';
  if (paidAmount > 0) return 'partial';
  return base; // sent / overdue stay as-is
}

export async function mintInvoiceNumber(workspaceId) {
  const highest = await invoiceRepository.findHighestMintedNumber(workspaceId, MINTED_PREFIX);
  let next = 1;
  if (highest) {
    const num = parseInt(highest.slice(MINTED_PREFIX.length), 10);
    if (Number.isFinite(num)) next = num + 1;
  }
  return `${MINTED_PREFIX}${String(next).padStart(MINTED_PAD, '0')}`;
}

function rethrowConflict(err, invoiceNumber) {
  if (err instanceof UniqueConstraintError && invoiceNumber) {
    throw new ConflictError(`Invoice "${invoiceNumber}" already exists in this workspace`);
  }
  throw err;
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    invoice_number: r.invoice_number,
    customer_name: r.customer_name,
    customer_email: r.customer_email,
    customer_address: r.customer_address,
    issue_date: r.issue_date,
    due_date: r.due_date,
    terms: r.terms,
    status: r.status,
    subtotal: Number(r.subtotal),
    gst_total: Number(r.gst_total),
    total: Number(r.total),
    paid_amount: Number(r.paid_amount),
    bank_account_id: r.bank_account_id,
    notes: r.notes,
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    items: (r.items || []).map((i) => ({
      id: i.id,
      position: i.position,
      product_id: i.product_id ?? null,
      sku: i.sku ?? null,
      description: i.description,
      quantity: Number(i.quantity),
      rate: Number(i.rate),
      amount: Number(i.amount),
      gst_status: i.gst_status,
      gst_mode: i.gst_mode || 'exclusive',
      gst_amount: Number(i.gst_amount),
    })),
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

export const invoiceService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await invoiceRepository.list(workspaceId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await invoiceRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Invoice');
    return project(row);
  },

  async approve(workspaceId, id) {
    const existing = await invoiceRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Invoice');
    if (existing.status !== 'draft') {
      throw new ValidationError(`Only a draft invoice can be approved (this one is ${existing.status})`);
    }
    await sequelize.transaction(async (t) => {
      await db.Invoice.update(
        { status: 'approved' },
        { where: { id, workspace_id: workspaceId }, transaction: t },
      );
      await postInvoiceSale(existing, { transaction: t });
    });
    return this.getById(workspaceId, id);
  },

  async create(workspaceId, data) {
    const invoiceNumber = data.invoice_number || (await mintInvoiceNumber(workspaceId));
    const lines = (data.items || []).map((l, i) => computeLine(l, i));
    const totals = computeTotals(lines);
    const paidAmount = 0;
    const status = deriveStatus(data.status, paidAmount, totals.total);

    try {
      return await sequelize
        .transaction(async (t) => {
          const invoice = await Invoice.create(
            {
              workspace_id: workspaceId,
              invoice_number: invoiceNumber,
              customer_name: data.customer_name,
              customer_email: blankToNull(data.customer_email),
              customer_address: blankToNull(data.customer_address),
              issue_date: data.issue_date,
              due_date: data.due_date || null,
              terms: blankToNull(data.terms),
              status,
              subtotal: totals.subtotal,
              gst_total: totals.gst_total,
              total: totals.total,
              paid_amount: paidAmount,
              bank_account_id: data.bank_account_id || null,
              notes: blankToNull(data.notes),
              attachments: data.attachments || [],
            },
            { transaction: t },
          );
          await InvoiceItem.bulkCreate(
            lines.map((l) => ({ ...l, workspace_id: workspaceId, invoice_id: invoice.id })),
            { transaction: t },
          );
          return invoice;
        })
        .then((invoice) => this.getById(workspaceId, invoice.id));
    } catch (err) {
      rethrowConflict(err, invoiceNumber);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await invoiceRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Invoice');

    const next = {};
    if (data.invoice_number !== undefined) next.invoice_number = data.invoice_number;
    if (data.customer_name !== undefined) next.customer_name = data.customer_name;
    if (data.customer_email !== undefined) next.customer_email = blankToNull(data.customer_email);
    if (data.customer_address !== undefined) next.customer_address = blankToNull(data.customer_address);
    if (data.issue_date !== undefined) next.issue_date = data.issue_date;
    if (data.due_date !== undefined) next.due_date = data.due_date || null;
    if (data.terms !== undefined) next.terms = blankToNull(data.terms);
    if (data.bank_account_id !== undefined) next.bank_account_id = data.bank_account_id || null;
    if (data.notes !== undefined) next.notes = blankToNull(data.notes);
    if (data.attachments !== undefined) next.attachments = data.attachments;
    if (data.paid_amount !== undefined) next.paid_amount = data.paid_amount;

    let lines = null;
    if (data.items !== undefined) {
      lines = data.items.map((l, i) => computeLine(l, i));
      const totals = computeTotals(lines);
      next.subtotal = totals.subtotal;
      next.gst_total = totals.gst_total;
      next.total = totals.total;
    }

    const requestedStatus = data.status ?? existing.status;
    const paidAmount = next.paid_amount ?? Number(existing.paid_amount);
    const total = next.total ?? Number(existing.total);
    next.status = deriveStatus(requestedStatus, paidAmount, total);

    try {
      await sequelize.transaction(async (t) => {
        await Invoice.update(next, {
          where: { id, workspace_id: workspaceId },
          transaction: t,
        });
        if (lines) {
          await InvoiceItem.destroy({
            where: { invoice_id: id, workspace_id: workspaceId },
            transaction: t,
          });
          await InvoiceItem.bulkCreate(
            lines.map((l) => ({ ...l, workspace_id: workspaceId, invoice_id: id })),
            { transaction: t },
          );
        }
      });
    } catch (err) {
      rethrowConflict(err, next.invoice_number);
    }
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await invoiceRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Invoice');
    await Invoice.destroy({ where: { id, workspace_id: workspaceId } });
    return { id, deleted: true };
  },

  async renderPdf(workspaceId, invoiceId) {
    const row = await invoiceRepository.findById(invoiceId, workspaceId);
    if (!row) throw new NotFoundError('Invoice');
    const invoice = project(row);
    const [workspace, businessSettings] = await Promise.all([
      Workspace.findByPk(workspaceId),
      BusinessSettings.findOne({ where: { workspace_id: workspaceId } }),
    ]);
    const ws = workspace?.toJSON?.() || workspace;
    const logoBuffer = await fetchLogoBuffer(ws?.logo_url);
    const { buffer, engine } = await renderInvoicePdf({
      invoice,
      workspace: ws,
      businessSettings: businessSettings?.toJSON?.() || businessSettings,
      logoBuffer,
    });
    return {
      buffer,
      engine,
      filename: `${invoice.invoice_number || 'invoice'}.pdf`,
    };
  },

  // POST /v1/invoices/:id/send
  async sendInvoice(workspaceId, invoiceId, body, ctx = {}) {
    const row = await invoiceRepository.findById(invoiceId, workspaceId);
    if (!row) throw new NotFoundError('Invoice');
    const invoice = project(row);
    if (invoice.status === 'void') {
      throw new ValidationError('Cannot send a voided invoice');
    }

    const recipient = (body?.to || invoice.customer_email || '').trim();
    if (!recipient) {
      throw new ValidationError(
        'No recipient email — set customer_email on the invoice or pass `to` in the request',
      );
    }

    // Workspace / business settings drive the PDF letterhead.
    const [workspace, businessSettings] = await Promise.all([
      Workspace.findByPk(workspaceId),
      BusinessSettings.findOne({ where: { workspace_id: workspaceId } }),
    ]);

    const ws = workspace?.toJSON?.() || workspace;
    const logoBuffer = await fetchLogoBuffer(ws?.logo_url);
    const { buffer: pdf } = await renderInvoicePdf({
      invoice,
      workspace: ws,
      businessSettings: businessSettings?.toJSON?.() || businessSettings,
      logoBuffer,
    });
    const filename = `${invoice.invoice_number || 'invoice'}.pdf`;

    const balance = round2(Number(invoice.total) - Number(invoice.paid_amount || 0));
    const payable = invoice.status !== 'paid' && invoice.status !== 'void' && balance > 0;
    const payUrl =
      payable && row.pay_token ? `${config.storefrontBaseUrl}/invoices/pay/${row.pay_token}` : null;

    const {
      subject: defaultSubject,
      html,
      text,
    } = buildInvoiceSentEmail({
      invoice,
      workspace,
      customMessage: body?.message || null,
      payUrl,
    });
    const subject = body?.subject?.trim() || defaultSubject;

    let messageId = null;
    try {
      const result = await sendEmail({
        to: recipient,
        subject,
        html,
        text,
        trackClicks: false,
        attachments: [{ filename, content: pdf, contentType: 'application/pdf' }],
      });
      messageId = result?.messageId ?? null;
    } catch (err) {
      logger.error({ err: err.message, workspaceId, invoiceId, recipient }, 'Invoice email send failed');
      throw err;
    }

    const isResend = invoice.sent_count > 0 || invoice.status !== 'draft';
    const eventType = isResend ? 'resent' : 'sent';
    const nextStatus = invoice.status === 'draft' ? 'sent' : invoice.status;

    await sequelize.transaction(async (t) => {
      await Invoice.update(
        {
          status: nextStatus,
          sent_at: new Date(),
          last_sent_to: recipient,
          sent_count: invoice.sent_count + 1,
        },
        { where: { id: invoiceId, workspace_id: workspaceId }, transaction: t },
      );
      // Recognise the receivable when the invoice is first issued (accrual).
      // Idempotent — a no-op on resend or if approve already posted it.
      await postInvoiceSale(invoice, { transaction: t });
      await InvoiceEvent.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoiceId,
          event_type: eventType,
          actor_user_id: ctx.userId || null,
          payload: {
            to: recipient,
            cc: body?.cc || [],
            subject,
            message_id: messageId,
            attached_pdf_name: filename,
            attached_pdf_bytes: pdf.length,
          },
        },
        { transaction: t },
      );
    });

    logger.info({ workspaceId, invoiceId, recipient, messageId, event: eventType }, 'Invoice sent');

    return this.getById(workspaceId, invoiceId);
  },

  /**
   * Record a payment against an invoice — the transactional core of mark-paid.
   *
   * Split out from markPaid (Jira 6.8) so bank reconciliation can settle an
   * invoice inside ITS transaction: matching a statement line to an invoice must
   * be all-or-nothing with the imported_transaction status flip, and markPaid
   * owns its own transaction so it cannot be composed.
   *
   * Reconciliation deliberately reuses this rather than writing its own journal.
   * Cash-vs-accrual and the GST split already live in postInvoiceSale /
   * postInvoicePayment; a second revenue-recognition path would drift from this
   * one the first time either changed.
   *
   * Returns plain data rather than re-reading the invoice: getById() outside the
   * caller's uncommitted transaction would return stale values.
   *
   * @param {object} [ctx]
   * @param {string} [ctx.userId]
   * @param {object} [ctx.transaction]  join the caller's transaction if given
   */
  async recordPayment(workspaceId, invoiceId, body, ctx = {}) {
    const invoice = await Invoice.findOne({
      where: { id: invoiceId, workspace_id: workspaceId },
      transaction: ctx.transaction,
    });
    if (!invoice) throw new NotFoundError('Invoice');
    if (invoice.status === 'void') {
      throw new ValidationError('Cannot record a payment against a voided invoice');
    }

    const amount = round2(Number(body.amount));
    const total = round2(Number(invoice.total));
    const alreadyPaid = round2(Number(invoice.paid_amount || 0));
    const remaining = round2(total - alreadyPaid);

    if (amount <= 0) {
      throw new ValidationError('Payment amount must be greater than zero');
    }
    if (amount - remaining > 0.005) {
      throw new ValidationError(
        `Payment exceeds outstanding balance — owed ${remaining.toFixed(2)}, sent ${amount.toFixed(2)}`,
      );
    }

    const newPaid = round2(alreadyPaid + amount);
    const fullyPaid = newPaid >= total - 0.005;
    const nextStatus = fullyPaid ? 'paid' : 'partial';

    const run = async (t) => {
      const payment = await InvoicePayment.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          amount,
          payment_date: body.payment_date,
          bank_account_id: body.bank_account_id,
          payment_method: body.payment_method || 'bank_transfer',
          reference: body.reference || null,
          note: body.note || null,
          recorded_by_user_id: ctx.userId || null,
        },
        { transaction: t },
      );

      // Book the receivable (DR AR / CR Income+GST) before settling it, in case
      // the invoice was issued before this posting existed. Idempotent — a no-op
      // when the sale was already posted at approve/send.
      await postInvoiceSale(invoice, { transaction: t });

      const { journal } = await postInvoicePayment(
        payment,
        {
          id: invoice.id,
          invoice_number: invoice.invoice_number,
          total: invoice.total,
          gst_total: invoice.gst_total,
        },
        { transaction: t },
      );
      await payment.update({ journal_id: journal.id }, { transaction: t });

      await Invoice.update(
        { paid_amount: newPaid, status: nextStatus },
        { where: { id: invoice.id, workspace_id: workspaceId }, transaction: t },
      );

      await InvoiceEvent.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          event_type: 'paid',
          actor_user_id: ctx.userId || null,
          payload: {
            payment_id: payment.id,
            amount,
            payment_date: body.payment_date,
            bank_account_id: body.bank_account_id,
            payment_method: payment.payment_method,
            reference: payment.reference || null,
            journal_id: journal.id,
            fully_paid: fullyPaid,
            remaining_after: round2(total - newPaid),
          },
        },
        { transaction: t },
      );

      return {
        invoice_id: invoice.id,
        payment_id: payment.id,
        journal_id: journal.id,
        status: nextStatus,
        paid_amount: newPaid,
        fully_paid: fullyPaid,
      };
    };

    // Join the caller's transaction when composed; open our own otherwise.
    // Same idiom as postingService.postInTransaction.
    const result = ctx.transaction
      ? await run(ctx.transaction)
      : await sequelize.transaction(run);

    logger.info({ workspaceId, invoiceId, status: nextStatus, paid_amount: newPaid }, 'invoice payment recorded');

    return result;
  },

  // POST /v1/invoices/:id/mark-paid — Jira 5.3.
  // Records a payment + posts the journal + flips status. All inside
  // ONE transaction so a posting failure rolls back the payment row.
  async markPaid(workspaceId, invoiceId, body, ctx = {}) {
    await this.recordPayment(workspaceId, invoiceId, body, ctx);
    return this.getById(workspaceId, invoiceId);
  },

  // ── Public "Pay now" flow (invoice email link) ──────────────────

  async getByPayToken(token) {
    const row = await Invoice.findOne({ where: { pay_token: token } });
    if (!row) throw new NotFoundError('Invoice');
    const inv = project(row);
    const ws = await Workspace.findByPk(inv.workspace_id);
    const balance = round2(Number(inv.total) - Number(inv.paid_amount));
    return {
      invoice_number: inv.invoice_number,
      status: inv.status,
      issue_date: inv.issue_date,
      due_date: inv.due_date,
      total: inv.total,
      paid_amount: inv.paid_amount,
      balance,
      currency: 'AUD',
      business_name: ws?.name || 'Business',
      payable: inv.status !== 'void' && inv.status !== 'paid' && balance > 0,
    };
  },

  // Create a Stripe Checkout session to pay the invoice balance. Funds route
  // to the merchant's connected account (destination charge), like storefront.
  async createPaySession(token, idempotencyKey) {
    const invoice = await Invoice.findOne({ where: { pay_token: token } });
    if (!invoice) throw new NotFoundError('Invoice');
    if (invoice.status === 'void') {
      throw new ValidationError('This invoice has been voided', { reason: 'invoice_void' });
    }
    const balance = round2(Number(invoice.total) - Number(invoice.paid_amount || 0));
    if (balance <= 0) {
      throw new ValidationError('This invoice is already paid', { reason: 'already_paid' });
    }

    const workspace = await Workspace.findByPk(invoice.workspace_id);
    if (!workspace?.stripe_account_id || !workspace.stripe_charges_enabled) {
      throw new ValidationError('This business is not set up to accept online payments yet', {
        reason: 'payments_not_enabled',
      });
    }

    const base = config.storefrontBaseUrl;
    const feeBps = config.stripe.platformFeeBps || 0;
    const applicationFeeAmount = feeBps > 0 ? Math.round((balance * 100 * feeBps) / 10000) : 0;

    let session;
    try {
      session = await getStripe().checkout.sessions.create(
        {
          mode: 'payment',
          customer_email: invoice.customer_email || undefined,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: 'aud',
                unit_amount: Math.round(balance * 100),
                product_data: { name: `Invoice ${invoice.invoice_number}` },
              },
            },
          ],
          success_url: `${base}/invoices/pay/${token}?paid=1`,
          cancel_url: `${base}/invoices/pay/${token}`,
          metadata: { invoice_id: invoice.id, workspace_id: invoice.workspace_id },
          payment_intent_data: {
            metadata: { invoice_id: invoice.id, workspace_id: invoice.workspace_id },
            transfer_data: { destination: workspace.stripe_account_id },
            ...(applicationFeeAmount > 0 ? { application_fee_amount: applicationFeeAmount } : {}),
          },
        },
        { idempotencyKey },
      );
    } catch (err) {
      logger.error({ err, invoiceId: invoice.id }, 'invoice pay: stripe session create failed');
      throw new ValidationError('Payment provider unavailable; please try again', {
        reason: 'stripe_failed',
      });
    }

    return { url: session.url };
  },

  // Webhook entry point: a Stripe Checkout session for an invoice completed.
  // Records the payment against Stripe Clearing and flips status. Idempotent
  // on the payment_intent so redelivered events don't double-pay.
  async recordStripePayment(workspaceId, invoiceId, { amount, paymentIntentId } = {}) {
    const invoice = await Invoice.findOne({ where: { id: invoiceId, workspace_id: workspaceId } });
    if (!invoice) return { skipped: 'not_found' };
    if (invoice.status === 'void') return { skipped: 'void' };

    if (paymentIntentId) {
      const dupe = await InvoicePayment.findOne({
        where: { workspace_id: workspaceId, invoice_id: invoiceId, reference: paymentIntentId },
      });
      if (dupe) return { skipped: 'duplicate' };
    }

    const total = round2(Number(invoice.total));
    const alreadyPaid = round2(Number(invoice.paid_amount || 0));
    const remaining = round2(total - alreadyPaid);
    const pay = round2(Math.min(Number(amount) || remaining, remaining));
    if (pay <= 0) return { skipped: 'nothing_due' };

    // Stripe-collected funds sit in Stripe Clearing until payout.
    const accounts = await ensureDefaultChart(workspaceId);
    const stripeClearing = accounts.get('stripe_clearing');
    if (!stripeClearing) throw new Error('Missing system account: stripe_clearing');

    const newPaid = round2(alreadyPaid + pay);
    const fullyPaid = newPaid >= total - 0.005;
    const nextStatus = fullyPaid ? 'paid' : 'partial';
    const today = new Date().toISOString().slice(0, 10);

    await sequelize.transaction(async (t) => {
      const payment = await InvoicePayment.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          amount: pay,
          payment_date: today,
          bank_account_id: stripeClearing.id,
          payment_method: 'card',
          reference: paymentIntentId || null,
          recorded_by_user_id: null,
        },
        { transaction: t },
      );
      await postInvoiceSale(invoice, { transaction: t });
      const { journal } = await postInvoicePayment(
        payment,
        {
          id: invoice.id,
          invoice_number: invoice.invoice_number,
          total: invoice.total,
          gst_total: invoice.gst_total,
        },
        { transaction: t },
      );
      await payment.update({ journal_id: journal.id }, { transaction: t });
      await Invoice.update(
        { paid_amount: newPaid, status: nextStatus },
        { where: { id: invoice.id, workspace_id: workspaceId }, transaction: t },
      );
      await InvoiceEvent.create(
        {
          workspace_id: workspaceId,
          invoice_id: invoice.id,
          event_type: 'paid',
          actor_user_id: null,
          payload: {
            payment_id: payment.id,
            amount: pay,
            payment_method: 'card',
            reference: paymentIntentId || null,
            journal_id: journal.id,
            fully_paid: fullyPaid,
            source: 'stripe',
          },
        },
        { transaction: t },
      );
    });

    logger.info({ workspaceId, invoiceId, status: nextStatus }, 'invoice paid via stripe');
    return { paid: pay, status: nextStatus };
  },
};

export { encodeCursor };
