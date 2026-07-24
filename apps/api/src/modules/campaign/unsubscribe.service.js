import jwt from 'jsonwebtoken';
import { config } from '../../lib/config.js';
import { db } from '../../db/models/index.js';
import { ValidationError } from '../../lib/errors.js';

const { Customer } = db;

// Words Twilio recipients text to opt out / back in (matches Twilio's own
// Advanced Opt-Out keyword set).
const STOP_WORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'];
const START_WORDS = ['START', 'YES', 'UNSTOP'];

/**
 * Sign a long-lived unsubscribe token. Unsubscribe links must keep working
 * indefinitely, so — unlike verification / reset links — this token has no
 * expiry. It carries only the ids needed to flip one customer's opt-out
 * flag; it grants no other access.
 */
export function signUnsubscribeToken({ customer_id, workspace_id, channel = 'email' }) {
  return jwt.sign({ purpose: 'unsubscribe', customer_id, workspace_id, channel }, config.jwt.accessSecret);
}

/** Build the customer-facing unsubscribe URL (the web confirmation page). */
export function buildUnsubscribeUrl(token) {
  const base = config.corsAllowlist[0] || 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export const unsubscribeService = {
  /** Verify a signed token and set the opt-out timestamp for its channel. */
  async apply(token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.accessSecret);
    } catch {
      throw new ValidationError('Unsubscribe link is invalid or has expired');
    }
    if (payload.purpose !== 'unsubscribe') throw new ValidationError('Invalid unsubscribe token');

    const { customer_id, workspace_id, channel } = payload;
    const customer = await Customer.findOne({ where: { id: customer_id, workspace_id } });
    // Generic message — never reveal whether the customer exists.
    if (!customer) throw new ValidationError('Unsubscribe link is invalid or has expired');

    const field = channel === 'sms' ? 'sms_unsubscribed_at' : 'unsubscribed_at';
    if (!customer[field]) {
      customer[field] = new Date();
      await customer.save();
    }
    return { unsubscribed: true, channel: channel === 'sms' ? 'sms' : 'email' };
  },

  /**
   * Twilio inbound-SMS webhook. A STOP keyword sets sms_unsubscribed_at; a
   * START keyword clears it. Matched by phone number across every workspace
   * (inbound SMS carries no tenant context, and an opt-out must apply
   * wherever that number is stored). Best-effort: relies on stored phone
   * numbers being in the same format Twilio delivers (E.164).
   */
  async handleSmsInbound({ from, body }) {
    const text = String(body || '')
      .trim()
      .toUpperCase();
    const isStop = STOP_WORDS.includes(text);
    const isStart = START_WORDS.includes(text);
    if ((!isStop && !isStart) || !from) return { matched: false };

    const customers = await Customer.findAll({ where: { phone: from } });
    let updated = 0;
    for (const c of customers) {
      c.sms_unsubscribed_at = isStop ? new Date() : null;
      await c.save();
      updated += 1;
    }
    return { matched: updated > 0, updated, action: isStop ? 'stop' : 'start' };
  },
};
