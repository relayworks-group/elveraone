import crypto from 'node:crypto';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

// ── Provider selection ──
// twilio → Twilio REST API (AU alphanumeric sender id or +61 number)
// noop   → log only (test + credential-less environments)
//
// We call Twilio's REST endpoint directly with fetch rather than the
// `twilio` SDK — Messages is a single form-encoded POST.
function resolveProvider() {
  if (config.env === 'test') return 'noop';
  if (config.twilio.accountSid && config.twilio.authToken && config.twilio.senderId) return 'twilio';
  return 'noop';
}
const provider = resolveProvider();

logger.info({ provider, from: config.twilio.senderId || null }, 'SMS transport initialized');

async function sendViaTwilio({ to, body, from }) {
  const { accountSid, authToken, senderId } = config.twilio;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
  const form = new URLSearchParams({ To: to, From: from || senderId, Body: body });

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload.message || `Twilio responded ${res.status}`);
    err.twilioCode = payload.code;
    err.status = res.status;
    throw err;
  }
  return { messageId: payload.sid || null };
}

async function sendViaNoop() {
  return { messageId: `noop:${Date.now()}` };
}

/**
 * Send a single SMS. Errors are logged and re-thrown so the campaign send
 * worker can retry transient failures.
 *
 * @param {{ to: string, body: string, from?: string }} options  `to` is an
 *   E.164 number; `from` overrides the platform sender (per-workspace id).
 * @returns {Promise<{ messageId: string|null }>}
 */
export async function sendSms({ to, body, from }) {
  try {
    const send = provider === 'twilio' ? sendViaTwilio : sendViaNoop;
    const { messageId } = await send({ to, body, from });
    logger.info({ to, provider, messageId }, 'SMS sent');
    return { messageId: messageId || null };
  } catch (err) {
    logger.error({ to, provider, err: err.message, twilioCode: err.twilioCode }, 'Failed to send SMS');
    throw err;
  }
}

/**
 * Validate Twilio's `X-Twilio-Signature` for an inbound webhook. Twilio
 * signs the full request URL with the POST params appended in sorted key
 * order, HMAC-SHA1 with the auth token, base64-encoded.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export function validateTwilioSignature({ authToken, signature, url, params }) {
  if (!authToken || !signature) return false;
  let data = url;
  for (const key of Object.keys(params).sort()) data += key + params[key];
  const expected = crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf-8')).digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Carrier-standard opt-out / opt-in keywords (matched case-insensitively,
// trimmed). Twilio's Advanced Opt-Out also auto-handles these, but we mirror
// them so consent state stays correct regardless of that setting.
const STOP_WORDS = new Set(['stop', 'stopall', 'unsubscribe', 'cancel', 'end', 'quit']);
const START_WORDS = new Set(['start', 'yes', 'unstop']);

export function isStopKeyword(body) {
  return STOP_WORDS.has(
    String(body || '')
      .trim()
      .toLowerCase(),
  );
}

export function isStartKeyword(body) {
  return START_WORDS.has(
    String(body || '')
      .trim()
      .toLowerCase(),
  );
}
