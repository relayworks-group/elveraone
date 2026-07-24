import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';
import { sequelize } from '../../db/connection.js';
import { logger } from '../../lib/logger.js';
import { postOrderSale } from '../accounting/posting.service.js';
import { sendEmail } from '../../integrations/email/index.js';
import { buildOrderConfirmationEmail } from '../../emails/order-confirmation.js';
import { planForPriceId } from '../../lib/plans.js';
import { connectService } from '../payments/connect.service.js';
import { customerService } from '../customer/customer.service.js';
import { invoiceService } from '../invoice/invoice.service.js';

const { Order, OrderItem, DiscountCode, Product, ProductVariation, StoreSettings, Workspace } = db;

/**
 * Per-type Stripe webhook handlers. Each handler:
 *   - Is idempotent (a re-delivered event is safe to re-run).
 *   - Runs the side-effects inside a DB transaction.
 *   - Returns nothing on success; throws to mark the event as `error` in
 *     stripe_events so it can be retried via Stripe's dashboard or a
 *     replay job.
 *
 * Unknown event types are logged and discarded — Stripe expects 200 for
 * any event it didn't ask us to handle, so silence here is correct.
 */
export const stripeHandlers = {
  // ── Storefront orders ──
  'checkout.session.completed': handleCheckoutCompleted,
  'checkout.session.async_payment_succeeded': handleCheckoutCompleted,
  'checkout.session.expired': handleCheckoutExpired,
  'checkout.session.async_payment_failed': handleCheckoutFailed,
  // ── SaaS subscription lifecycle (Elvera billing the merchant) ──
  'customer.subscription.created': handleSubscriptionUpserted,
  'customer.subscription.updated': handleSubscriptionUpserted,
  'customer.subscription.deleted': handleSubscriptionDeleted,
  'invoice.payment_succeeded': handleInvoicePaymentSucceeded,
  'invoice.payment_failed': handleInvoicePaymentFailed,
  // ── Stripe Connect (merchant storefront accounts, ADR 0001) ──
  'account.updated': handleAccountUpdated,
};

/**
 * A merchant's connected account changed (onboarding progressed, a
 * capability flipped). Sync the cached charges/payouts flags onto the
 * workspace so checkout gating reflects reality without an extra API call.
 * Connect events carry the account object directly.
 */
async function handleAccountUpdated(event) {
  const account = event.data?.object;
  if (account?.id) await connectService.syncByAccountId(account.id, account);
}

/**
 * Flip pending Order → paid. In the same transaction:
 *   - bump DiscountCode.times_used
 *   - post the sale journal (sale / GST collected / shipping / COGS)
 * After the transaction commits:
 *   - send the order-confirmation email (best-effort; logs if it fails)
 *
 * Every step is idempotent on its own:
 *   - The early-return on `status === 'paid'` covers status/usage/journal
 *     re-runs from a parallel delivery that beat us to the dedupe insert.
 *   - The journals UNIQUE index (workspace_id, source_type='order',
 *     source_id) is the DB-level second line of defence — the posting
 *     service catches the unique-violation and returns
 *     `{ replayed: true }` instead of re-posting.
 *   - The email send is skipped when the order was already paid before
 *     we got the row lock (the customer already received it).
 */
async function handleCheckoutCompleted(event) {
  const session = event.data?.object || {};

  const invoiceId = session.metadata?.invoice_id;
  if (invoiceId) {
    const workspaceId = session.metadata?.workspace_id;
    const amount = Number(session.amount_total || 0) / 100;
    const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null;
    const res = await invoiceService.recordStripePayment(workspaceId, invoiceId, {
      amount,
      paymentIntentId,
    });
    logger.info({ eventId: event.id, invoiceId, res }, 'stripe webhook: invoice payment processed');
    return;
  }

  const orderId = session.metadata?.order_id;
  const sessionId = session.id;

  const where = orderId ? { id: orderId } : sessionId ? { stripe_session_id: sessionId } : null;
  if (!where) {
    logger.warn({ eventId: event.id }, 'stripe webhook: completed event has no order linkage');
    return;
  }

  // Whether this delivery is the one that actually flipped pending → paid.
  // Drives the email send after commit; a redelivery never re-emails.
  let firstTransition = false;
  let order = null;

  await sequelize.transaction(async (t) => {
    order = await Order.findOne({ where, transaction: t, lock: t.LOCK.UPDATE });
    if (!order) {
      logger.warn({ eventId: event.id, where }, 'stripe webhook: order not found for completed event');
      return;
    }
    if (order.status === 'paid' || order.status === 'refunded') return;

    firstTransition = true;
    const paymentIntentId =
      typeof session.payment_intent === 'string' ? session.payment_intent : order.stripe_payment_intent_id;

    await order.update(
      {
        status: 'paid',
        paid_at: new Date(),
        stripe_payment_intent_id: paymentIntentId || null,
        stripe_session_id: sessionId || order.stripe_session_id,
      },
      { transaction: t },
    );

    // Discount usage — increment ONLY here, not at session-create
    // (see CLAUDE.md "What to avoid").
    if (order.discount_code_id) {
      await DiscountCode.update(
        { times_used: sequelize.literal('times_used + 1') },
        {
          where: { id: order.discount_code_id, workspace_id: order.workspace_id },
          transaction: t,
        },
      );
    }

    // Post the sale journal. The UNIQUE index on
    // (workspace_id, source_type='order', source_id) makes this safe to
    // re-run; the service catches UniqueConstraintError. We still want
    // the firstTransition guard above so a redelivery doesn't even
    // attempt the post — cheaper to short-circuit.
    const items = await OrderItem.findAll({
      where: { order_id: order.id },
      transaction: t,
    });
    await postOrderSale(order, items, { transaction: t });
  });

  // ── Post-commit: order-confirmation email ──
  // Outside the transaction because (a) email send is external I/O and
  // (b) a failed send must not roll back the paid status. Skipped for
  // redeliveries (the customer already got it on the first delivery).
  if (firstTransition && order) {
    // Refresh the customer's cached lifetime stats (total_spent, orders_count,
    // last_order_at) now that this order counts as paid. Post-commit + its own
    // try/catch: a stats-cache miss must never roll back or block the payment.
    try {
      await customerService.recomputeStatsByEmail(order.workspace_id, order.contact_email);
    } catch (err) {
      logger.error(
        { err, orderId: order.id, eventId: event.id },
        'stripe webhook: order paid but customer stats recompute failed',
      );
    }

    try {
      const items = await OrderItem.findAll({ where: { order_id: order.id } });
      const settings = await StoreSettings.findOne({ where: { workspace_id: order.workspace_id } });
      const workspace = await Workspace.findByPk(order.workspace_id);
      const email = buildOrderConfirmationEmail({
        order: order.toJSON(),
        items: items.map((i) => i.toJSON()),
        store: {
          name: settings?.store_name || workspace?.name || 'Your store',
          email: settings?.store_email || null,
        },
      });
      await sendEmail({
        to: order.contact_email,
        subject: email.subject,
        html: email.html,
        text: email.text,
        // Receipts shouldn't go through click-tracking proxies — keeps
        // bounce paths simple and avoids breaking when the branded link
        // domain misprovisions.
        trackClicks: false,
      });
    } catch (err) {
      logger.error(
        { err, orderId: order.id, eventId: event.id },
        'stripe webhook: order paid but confirmation email failed',
      );
      // Intentionally NOT rethrown — the order is genuinely paid and
      // we don't want Stripe to retry the whole event over an email
      // glitch. Operator can resend manually from the admin UI.
    }
  }
}

/**
 * Flip pending Order → cancelled and restore reserved stock. Stripe
 * fires this 24h after a session is created without a successful
 * payment, so it's also our background "release abandoned reservations"
 * signal — no separate job needed for the Stripe path.
 */
async function handleCheckoutExpired(event) {
  const session = event.data?.object || {};
  const orderId = session.metadata?.order_id;
  const sessionId = session.id;

  const where = orderId ? { id: orderId } : sessionId ? { stripe_session_id: sessionId } : null;
  if (!where) return;

  await sequelize.transaction(async (t) => {
    const order = await Order.findOne({ where, transaction: t, lock: t.LOCK.UPDATE });
    if (!order) return;
    if (order.status !== 'pending') return; // paid/failed/cancelled stay put

    await releaseStockFor(order, t);
    await order.update({ status: 'cancelled' }, { transaction: t });
  });
}

async function handleCheckoutFailed(event) {
  const session = event.data?.object || {};
  const orderId = session.metadata?.order_id;
  const sessionId = session.id;
  const where = orderId ? { id: orderId } : sessionId ? { stripe_session_id: sessionId } : null;
  if (!where) return;

  await sequelize.transaction(async (t) => {
    const order = await Order.findOne({ where, transaction: t, lock: t.LOCK.UPDATE });
    if (!order) return;
    if (order.status !== 'pending') return;
    await releaseStockFor(order, t);
    await order.update({ status: 'failed' }, { transaction: t });
  });
}

/**
 * Restore stock that was deducted at Order-create time, for every
 * line whose product still exists and is tracked. Mirrors the
 * checkout decrement rule: a line that decremented a variation's own
 * pool (variation still exists with tracked stock) restores there;
 * everything else restores to the product-level pool.
 */
async function releaseStockFor(order, t) {
  const items = await OrderItem.findAll({
    where: { order_id: order.id },
    transaction: t,
  });
  if (items.length === 0) return;

  const variationIds = items.map((it) => it.variation_id).filter(Boolean);
  const variations = variationIds.length
    ? await ProductVariation.findAll({
        where: { workspace_id: order.workspace_id, id: { [Op.in]: variationIds } },
        transaction: t,
      })
    : [];
  const variationById = new Map(variations.map((v) => [v.id, v]));

  const byProduct = new Map();
  for (const it of items) {
    if (!it.product_id) continue;
    const v = it.variation_id ? variationById.get(it.variation_id) : null;
    if (v && v.stock_quantity != null) {
      await v.update(
        { stock_quantity: sequelize.literal(`stock_quantity + ${Number(it.qty)}`) },
        { transaction: t },
      );
      continue;
    }
    byProduct.set(it.product_id, (byProduct.get(it.product_id) || 0) + Number(it.qty));
  }
  if (byProduct.size === 0) return;

  const products = await Product.findAll({
    where: {
      workspace_id: order.workspace_id,
      track_inventory: true,
      id: { [Op.in]: [...byProduct.keys()] },
    },
    transaction: t,
  });
  for (const p of products) {
    const qty = byProduct.get(p.id);
    if (!qty) continue;
    await p.update(
      { stock_quantity: sequelize.literal(`stock_quantity + ${Number(qty)}`) },
      { transaction: t },
    );
  }
}

// ──────────────────────────────────────────────────────────────────
//  Subscription lifecycle — Elvera billing the merchant
// ──────────────────────────────────────────────────────────────────

/**
 * Resolve a Workspace from a subscription/invoice event. Prefers the
 * subscription id (1:1 with workspace and stable), falls back to the
 * customer id (handles created-but-not-yet-linked subscriptions).
 *
 * Returns null when no workspace matches — the event is for a
 * customer that lives in Stripe but doesn't have a workspace row
 * here. We log and skip rather than failing the webhook; this can
 * happen during cleanup of stale Stripe test data.
 */
async function findWorkspaceForBilling({ customerId, subscriptionId }, { transaction, lock } = {}) {
  if (subscriptionId) {
    const ws = await Workspace.findOne({
      where: { stripe_subscription_id: subscriptionId },
      transaction,
      lock,
    });
    if (ws) return ws;
  }
  if (customerId) {
    const ws = await Workspace.findOne({
      where: { stripe_customer_id: customerId },
      transaction,
      lock,
    });
    if (ws) return ws;
  }
  return null;
}

/**
 * Stripe sends an epoch-seconds integer for period timestamps. Convert
 * to Date, tolerating NULL.
 */
function epochToDate(s) {
  if (s == null) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return new Date(n * 1000);
}

/**
 * customer.subscription.created OR customer.subscription.updated.
 *
 * Idempotent: every field we write is derived from the event payload,
 * so a re-delivery converges to the same row state. We don't compare
 * old/new state because Stripe's "current truth" is authoritative —
 * the latest delivery wins.
 *
 * Plan + product_limit + user_limit are derived from the first
 * item's price_id via the env-backed mapping in lib/plans.js.
 * Single-item subs only for v1; the first item wins for multi-item
 * subs (we log).
 */
async function handleSubscriptionUpserted(event) {
  const sub = event.data?.object || {};
  const customerId = typeof sub.customer === 'string' ? sub.customer : null;
  const subscriptionId = sub.id;

  if (!subscriptionId) {
    logger.warn({ eventId: event.id }, 'subscription event has no subscription id');
    return;
  }

  const item = Array.isArray(sub.items?.data) ? sub.items.data[0] : null;
  const priceId = item?.price?.id || null;
  if (Array.isArray(sub.items?.data) && sub.items.data.length > 1) {
    logger.info(
      { eventId: event.id, subscriptionId, itemCount: sub.items.data.length },
      'subscription has multiple line items; using first for plan resolution',
    );
  }

  const planDef = planForPriceId(priceId);
  const status = String(sub.status || 'incomplete');
  const currentPeriodEnd = epochToDate(sub.current_period_end);
  const trialEnd = epochToDate(sub.trial_end);

  await sequelize.transaction(async (t) => {
    const ws = await findWorkspaceForBilling(
      { customerId, subscriptionId },
      { transaction: t, lock: t.LOCK.UPDATE },
    );
    if (!ws) {
      logger.warn(
        { eventId: event.id, subscriptionId, customerId },
        'subscription event: no workspace linked to customer/subscription',
      );
      return;
    }

    // Persist the linkage so future deliveries can resolve by sub id
    // (faster + survives a customer-id rewrite).
    await ws.update(
      {
        stripe_customer_id: customerId || ws.stripe_customer_id,
        stripe_subscription_id: subscriptionId,
        stripe_price_id: priceId || ws.stripe_price_id,
        plan: planDef.tier,
        product_limit: planDef.product_limit,
        user_limit: planDef.user_limit,
        subscription_status: status,
        current_period_end: currentPeriodEnd || ws.current_period_end,
        trial_ends_at: trialEnd || ws.trial_ends_at,
      },
      { transaction: t },
    );
  });
}

/**
 * customer.subscription.deleted — sub has ended (after explicit cancel
 * or terminal payment failure). Downgrade to trial and clear the
 * Stripe sub linkage; keep the customer id so a re-subscription on
 * the same customer record threads back to the same workspace.
 *
 * `current_period_end` is preserved — billing UIs use it to show
 * "access through MMM DD" until the row is overwritten by the next
 * subscription.
 */
async function handleSubscriptionDeleted(event) {
  const sub = event.data?.object || {};
  const customerId = typeof sub.customer === 'string' ? sub.customer : null;
  const subscriptionId = sub.id;

  await sequelize.transaction(async (t) => {
    const ws = await findWorkspaceForBilling(
      { customerId, subscriptionId },
      { transaction: t, lock: t.LOCK.UPDATE },
    );
    if (!ws) {
      logger.warn(
        { eventId: event.id, subscriptionId, customerId },
        'subscription.deleted: no workspace linked',
      );
      return;
    }
    // Idempotent: if we already processed a prior delete delivery,
    // these fields are already canceled/null and the update is a no-op.
    const trialDef = planForPriceId(null);
    await ws.update(
      {
        plan: 'trial',
        product_limit: trialDef.product_limit,
        user_limit: trialDef.user_limit,
        subscription_status: 'canceled',
        stripe_subscription_id: null,
        stripe_price_id: null,
      },
      { transaction: t },
    );
  });
}

/**
 * invoice.payment_succeeded — recurring renewal cleared. Bump the
 * period end + clear any past_due / unpaid state. Often arrives
 * alongside a customer.subscription.updated; both handlers are safe
 * to no-op against the converged state.
 */
async function handleInvoicePaymentSucceeded(event) {
  const invoice = event.data?.object || {};
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : null;
  const subscriptionId = typeof invoice.subscription === 'string' ? invoice.subscription : null;
  // Subscriptions live in invoice.lines[].period.end; pick the latest
  // period across lines (covers one-off + recurring on the same invoice).
  let latestPeriodEnd = null;
  for (const line of invoice.lines?.data || []) {
    const end = epochToDate(line.period?.end);
    if (end && (!latestPeriodEnd || end > latestPeriodEnd)) latestPeriodEnd = end;
  }

  await sequelize.transaction(async (t) => {
    const ws = await findWorkspaceForBilling(
      { customerId, subscriptionId },
      { transaction: t, lock: t.LOCK.UPDATE },
    );
    if (!ws) {
      logger.warn(
        { eventId: event.id, subscriptionId, customerId },
        'invoice.payment_succeeded: no workspace linked',
      );
      return;
    }
    await ws.update(
      {
        subscription_status: 'active',
        current_period_end: latestPeriodEnd || ws.current_period_end,
      },
      { transaction: t },
    );
  });
}

/**
 * invoice.payment_failed — recurring payment failed (Stripe will
 * retry per its dunning settings). Don't downgrade the plan; flip
 * status to `past_due` so feature gates can show a banner and the
 * billing UI knows to surface a "fix payment method" CTA. Stripe
 * sends a separate subscription.updated → 'unpaid' or 'canceled' if
 * dunning is exhausted.
 */
async function handleInvoicePaymentFailed(event) {
  const invoice = event.data?.object || {};
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : null;
  const subscriptionId = typeof invoice.subscription === 'string' ? invoice.subscription : null;

  await sequelize.transaction(async (t) => {
    const ws = await findWorkspaceForBilling(
      { customerId, subscriptionId },
      { transaction: t, lock: t.LOCK.UPDATE },
    );
    if (!ws) {
      logger.warn(
        { eventId: event.id, subscriptionId, customerId },
        'invoice.payment_failed: no workspace linked',
      );
      return;
    }
    // Idempotent: if Stripe already pushed `unpaid` / `canceled` via
    // subscription.updated, don't regress to past_due.
    if (['unpaid', 'canceled', 'incomplete_expired'].includes(ws.subscription_status)) return;
    await ws.update({ subscription_status: 'past_due' }, { transaction: t });
  });
}
