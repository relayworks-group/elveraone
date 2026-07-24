import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

// ── Provider selection at module load ──
// twilio → real SMS via the Twilio REST API (staging/prod, creds present)
// noop   → log only, never send (test runs, or dev without Twilio creds)
//
// Mirrors the email adapter's shape so callers stay provider-agnostic:
// "switching providers is a config change."
function selectProvider() {
  if (config.env === 'test') return 'noop';
  const { accountSid, authToken, senderId } = config.twilio;
  if (accountSid && authToken && senderId) return 'twilio';
  return 'noop';
}
const provider = selectProvider();

// The Twilio SDK is loaded lazily on first real send so environments that
// never send SMS (tests, dev without creds) don't need the package resolved.
let twilioClient = null;
async function getTwilioClient() {
  if (twilioClient) return twilioClient;
  const { default: twilio } = await import('twilio');
  twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);
  return twilioClient;
}

logger.info({ provider, from: config.twilio.senderId || null }, 'SMS transport initialized');

/**
 * Send an SMS. Returns `{ messageId }` (the Twilio message SID, or a fake id
 * for the noop provider) so campaign senders can persist it on the send row.
 * Errors are logged and re-thrown — callers decide whether to swallow.
 *
 * @param {{ to: string, body: string }} options
 * @returns {Promise<{ messageId: string|null }>}
 */
export async function sendSms({ to, body }) {
  try {
    if (provider === 'noop') {
      logger.info({ to, provider }, 'SMS sent (noop)');
      return { messageId: `noop-sms:${Date.now()}` };
    }
    const client = await getTwilioClient();
    const msg = await client.messages.create({ to, from: config.twilio.senderId, body });
    logger.info({ to, provider, messageId: msg.sid }, 'SMS sent');
    return { messageId: msg.sid };
  } catch (err) {
    logger.error({ to, provider, err: err.message }, 'Failed to send SMS');
    throw err;
  }
}
