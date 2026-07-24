import express from 'express';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { validateTwilioSignature } from '../../integrations/sms/index.js';
import { handleInboundSms } from './twilio.handlers.js';

const twilioWebhookRouter = express.Router();

// Empty TwiML — acknowledges receipt without sending an auto-reply (Twilio
// Advanced Opt-Out already sends the STOP/START confirmation).
const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

/**
 * POST /v1/webhooks/twilio/sms — inbound SMS (incl. STOP/START opt-out).
 *
 * Mounted before the global JSON parser (app.js), so this route applies its
 * own urlencoded parser for Twilio's form post. Authenticity is the
 * X-Twilio-Signature HMAC over the exact public URL + posted params; set
 * TWILIO_WEBHOOK_URL to that URL so signature validation isn't fooled by
 * reverse-proxy host/scheme rewriting.
 */
twilioWebhookRouter.post('/twilio/sms', express.urlencoded({ extended: false }), async (req, res) => {
  if (!config.twilio.authToken) {
    logger.error('TWILIO_AUTH_TOKEN not configured; rejecting webhook');
    return res.status(503).json({ error: { code: 'twilio_webhook_not_configured' } });
  }

  const signature = req.get('X-Twilio-Signature');
  const url = config.twilio.webhookUrl || `${req.protocol}://${req.get('host')}${req.originalUrl}`;
  const ok = validateTwilioSignature({
    authToken: config.twilio.authToken,
    signature,
    url,
    params: req.body || {},
  });
  if (!ok) {
    logger.warn('twilio webhook signature verification failed');
    return res.status(403).json({ error: { code: 'invalid_signature' } });
  }

  try {
    await handleInboundSms({ from: req.body.From, to: req.body.To, body: req.body.Body });
  } catch (err) {
    logger.error({ err: err.message }, 'twilio inbound handler failed');
    // 200 anyway — Twilio retries on non-2xx, and the opt-out update is
    // idempotent, but a retry storm helps no one. The error is logged.
  }

  res.type('text/xml').status(200).send(EMPTY_TWIML);
});

export { twilioWebhookRouter };
