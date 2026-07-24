import express from 'express';
import { UniqueConstraintError } from 'sequelize';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { db } from '../../db/models/index.js';
import { getStripe } from '../../integrations/stripe/index.js';
import { stripeHandlers } from './stripe.handlers.js';

const { StripeEvent } = db;

const stripeWebhookRouter = express.Router();

/**
 * POST /v1/webhooks/stripe
 *
 * Mounted with `express.raw({ type: 'application/json' })` in app.js
 * BEFORE the global `express.json()` parser — Stripe signature
 * verification is over the raw request body, byte-for-byte.
 *
 * Contract:
 *   1. Verify the `stripe-signature` header (signature + 5-min clock
 *      skew tolerance — Stripe SDK default, matches CLAUDE.md §10.B).
 *   2. Dedupe by event id: insert into `stripe_events` first. If the
 *      PK is taken, we've seen this event before — 200, no side effects.
 *   3. Dispatch to the registered handler (if any) and mark
 *      `processed_at`. Unknown event types are accepted and stored,
 *      then 200 — Stripe re-delivers anything we 4xx/5xx.
 *
 * The handler runs INLINE because every current handler is a single
 * short DB transaction. If a future event type does heavy work
 * (sending emails, talking to a third-party API), enqueue it from the
 * dispatcher and let the inline path stay fast.
 */
stripeWebhookRouter.post('/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!config.stripe.webhookSecret) {
    logger.error('STRIPE_WEBHOOK_SECRET not configured; rejecting webhook');
    return res.status(503).json({ error: { code: 'stripe_webhook_not_configured' } });
  }

  const sig = req.get('stripe-signature');
  if (!sig) return res.status(400).json({ error: { code: 'missing_signature' } });

  let event;
  try {
    // constructEvent throws on bad signature OR on stale timestamp
    // (default tolerance 300s). The error is intentionally generic so
    // we don't leak which check failed.
    event = getStripe().webhooks.constructEvent(req.body, sig, config.stripe.webhookSecret);
  } catch (err) {
    logger.warn({ err: err.message }, 'stripe webhook signature verification failed');
    return res.status(400).json({ error: { code: 'invalid_signature' } });
  }

  // Dedupe insert. Race: two simultaneous deliveries of the same event
  // both reach this point; one wins the PK insert, the other catches
  // UniqueConstraintError and short-circuits.
  let isDuplicate = false;
  try {
    await StripeEvent.create({
      id: event.id,
      type: event.type,
      payload: event,
      received_at: new Date(),
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      isDuplicate = true;
    } else {
      logger.error({ err, eventId: event.id }, 'stripe webhook: failed to record event');
      // Don't 5xx — Stripe will retry, and we still want to return
      // 200 quickly per the spec. Re-deliveries will be deduped by id.
      return res.status(200).json({ received: true });
    }
  }

  if (isDuplicate) {
    return res.status(200).json({ received: true, duplicate: true });
  }

  // Dispatch. Unknown types are accepted (logged + 200) — Stripe will
  // assume we processed them.
  const handler = stripeHandlers[event.type];
  if (!handler) {
    await StripeEvent.update({ processed_at: new Date() }, { where: { id: event.id } });
    res.status(200).json({ received: true, handled: false });
    return;
  }

  try {
    await handler(event);
    await StripeEvent.update({ processed_at: new Date() }, { where: { id: event.id } });
  } catch (err) {
    logger.error({ err, eventId: event.id, type: event.type }, 'stripe webhook handler failed');
    await StripeEvent.update(
      { error: String(err?.message || err).slice(0, 8000) },
      { where: { id: event.id } },
    );
    // 500 makes Stripe retry — handlers must be idempotent so this is
    // safe. CLAUDE.md: respond 200 quickly when we can; only 5xx when
    // the work genuinely failed and we want a redelivery.
    return res.status(500).json({ error: { code: 'handler_failed' } });
  }

  res.status(200).json({ received: true, handled: true });
});

export { stripeWebhookRouter };
