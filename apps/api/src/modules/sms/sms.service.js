import { AppError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { sendSms } from '../../integrations/sms/index.js';
import { customerInteractionService } from '../customer/customer-interaction.service.js';
import { logger } from '../../lib/logger.js';

const { Customer, BusinessSettings } = db;

// Strip formatting (spaces, dashes, parens) down to +digits so the provider
// gets something dialable regardless of how the number was typed.
function normalisePhone(raw) {
  const cleaned = String(raw || '').replace(/[()\s-]/g, '');
  if (!/^\+?\d{6,15}$/.test(cleaned)) {
    throw new ValidationError('Enter a valid phone number (e.g. +61 412 345 678)');
  }
  return cleaned;
}

export const smsService = {
  /**
   * One-off SMS to a single recipient (Jira 7.x follow-up). Two entry shapes:
   *   - { customer_id, body }          → the customer's stored phone
   *   - { customer_id?, phone, body }  → an explicit number (ad-hoc, or an
   *                                      override of the customer's phone)
   *
   * Uses the same per-workspace sender as campaign sends. When the recipient
   * maps to a customer (by id, or by matching the raw number to a customer's
   * phone), the send is logged as an outbound 'sms' interaction on their
   * timeline and their STOP opt-out is respected.
   */
  async sendOne(workspaceId, { customer_id, phone, body }, ctx = {}) {
    let customer = null;
    if (customer_id) {
      customer = await Customer.findOne({ where: { id: customer_id, workspace_id: workspaceId } });
      if (!customer) throw new NotFoundError('Customer');
    }

    const rawTo = phone || customer?.phone;
    if (!rawTo) {
      throw new ValidationError('This customer has no phone number on file — enter one to send');
    }
    const to = normalisePhone(rawTo);

    // Ad-hoc number that actually belongs to a known customer — attach it so
    // the opt-out check and the interaction log still apply.
    if (!customer) {
      customer = await Customer.findOne({ where: { workspace_id: workspaceId, phone: rawTo } });
    }

    // Respect STOP: a customer who opted out must not be messaged again from
    // this workspace (Twilio would reject it against the same sender anyway).
    if (customer?.unsubscribed_at) {
      throw new ValidationError(
        `${customer.name || 'This customer'} has opted out of SMS (STOP) — sending is blocked`,
      );
    }

    const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });

    let messageId;
    try {
      ({ messageId } = await sendSms({ to, body, from: settings?.sms_sender_id || undefined }));
    } catch (err) {
      // Surface an honest 502 instead of a masked 500. Two distinct shapes:
      //  - network/DNS failure (undici throws a bare "fetch failed") — the
      //    server can't reach api.twilio.com at all;
      //  - a Twilio rejection (bad sender, unverified trial number, …) whose
      //    message is actionable and safe to pass through.
      const netCause = err.cause?.code || null;
      const message =
        err.message === 'fetch failed'
          ? `Could not reach the SMS provider${netCause ? ` (${netCause})` : ''} — this server has no network/DNS access to api.twilio.com`
          : `SMS provider rejected the message: ${err.message}`;
      throw new AppError(message, 502, 'sms_send_failed');
    }

    // Log on the customer timeline (post-send; a logging failure must not
    // report the SMS as unsent — it already left).
    let interaction = null;
    if (customer) {
      try {
        interaction = await customerInteractionService.create(
          workspaceId,
          customer.id,
          {
            type: 'sms',
            direction: 'outbound',
            body,
            channel_metadata: { to, provider_message_id: messageId || null, one_off: true },
          },
          ctx,
        );
      } catch (err) {
        logger.error({ err: err.message, customerId: customer.id }, 'SMS sent but interaction log failed');
      }
    }

    return {
      message_id: messageId || null,
      to,
      customer_id: customer?.id || null,
      interaction_id: interaction?.id || null,
    };
  },
};
