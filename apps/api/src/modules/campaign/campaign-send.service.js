import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { config } from '../../lib/config.js';
import { generateId } from '../../lib/ids.js';
import { db } from '../../db/models/index.js';
import { customerSegmentService } from '../customer/customer-segment.service.js';
import { sendEmail } from '../../integrations/email/index.js';
import { sendSms } from '../../integrations/sms/index.js';
import { buildCampaignEmail } from '../../emails/campaign.js';
import { createUnsubscribeToken } from '../../lib/unsubscribe-token.js';
import { campaignRepository } from './campaign.repository.js';

const { Campaign, Customer, Workspace, BusinessSettings, CustomerSegment, CustomerSegmentMember } = db;

// Errors we never retry — the recipient or content is the problem, not a
// transient provider hiccup. Everything else (timeouts, 5xx, network) is
// treated as transient and re-thrown for BullMQ to retry with backoff.
function isPermanent(err) {
  if (err && err.permanent === true) return true;
  // Providers surface the HTTP status on different fields: Twilio/our SMS +
  // Postmark → err.status; SendGrid → err.code; SES v3 → err.$metadata.
  const status = err?.status ?? err?.statusCode ?? err?.code ?? err?.$metadata?.httpStatusCode;
  const n = Number(status);
  return Number.isFinite(n) && n >= 400 && n < 500 && n !== 429;
}

// ── Personalization ──────────────────────────────────────────────────
// Only broadcast-safe variables are substituted. Order/cart tokens have
// no value in a standalone broadcast, so unknown tokens are left intact
// rather than blanked — the editor advertises which vars are available.
function firstName(name) {
  return (
    String(name || '')
      .trim()
      .split(/\s+/)[0] || ''
  );
}

function buildVars(customer, storeName, unsubscribeUrl) {
  return {
    '{{first_name}}': firstName(customer.name),
    '{{name}}': customer.name || '',
    '{{email}}': customer.email || '',
    '{{phone}}': customer.phone || '',
    '{{store_name}}': storeName || '',
    '{{unsubscribe}}': unsubscribeUrl,
  };
}

export function personalize(text, vars) {
  return String(text || '').replace(/\{\{[^}]+\}\}/g, (token) =>
    Object.prototype.hasOwnProperty.call(vars, token) ? vars[token] : token,
  );
}

// ── Audience resolution ──────────────────────────────────────────────
// Returns consented, reachable Customer rows for the campaign's channel:
//   - no segment  → every consented customer in the workspace
//   - criteria    → live evaluation via the segment service
//   - static      → explicit membership join
// Marketing consent is required for all sends (AU Spam Act 2003); a
// customer with no email (email channel) or no phone (sms) is unreachable
// and excluded.
async function resolveAudience(workspaceId, campaign) {
  // Opt-out always wins over opt-in: consented AND not unsubscribed.
  const consented = (c) => c.marketing_consent && !c.unsubscribed_at;

  let customers;
  // `all_customers` is an explicit broadcast to everyone consented — ignore any
  // segment that may be stored on the row. A campaign with no segment behaves
  // the same way.
  if (campaign.trigger === 'all_customers' || !campaign.segment_id) {
    customers = await Customer.findAll({
      where: { workspace_id: workspaceId, marketing_consent: true, unsubscribed_at: null },
    });
  } else {
    const segment = await CustomerSegment.findOne({
      where: { id: campaign.segment_id, workspace_id: workspaceId },
    });
    if (!segment) throw new ValidationError('Campaign segment no longer exists');

    if (segment.type === 'static') {
      const members = await CustomerSegmentMember.findAll({
        where: { segment_id: segment.id, workspace_id: workspaceId },
        attributes: ['customer_id'],
        raw: true,
      });
      const ids = members.map((m) => m.customer_id);
      customers = ids.length
        ? await Customer.findAll({
            where: {
              workspace_id: workspaceId,
              id: { [Op.in]: ids },
              marketing_consent: true,
              unsubscribed_at: null,
            },
          })
        : [];
    } else {
      const rows = await customerSegmentService.evaluate(workspaceId, segment, { limit: 100000 });
      customers = rows.filter(consented);
    }
  }

  const reachable = campaign.channel === 'email' ? (c) => c.email : (c) => c.phone;
  return customers
    .filter(reachable)
    .map((c) => ({ customer_id: c.id, recipient: campaign.channel === 'email' ? c.email : c.phone }));
}

// Store name (for {{store_name}}) + the workspace's SMS sender, in one read.
async function loadBranding(workspaceId) {
  const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
  let storeName = settings?.business_name || '';
  if (!storeName) {
    const ws = await Workspace.findByPk(workspaceId);
    storeName = ws?.name || '';
  }
  return { storeName, smsSender: settings?.sms_sender_id || null };
}

export const campaignSendService = {
  // Resolve the audience and create one pending campaign_sends row per
  // recipient. Idempotent: bulkCreate ignores duplicates, so a retried
  // prepare job re-uses the existing rows. Returns the pending rows.
  async prepare(workspaceId, campaignId) {
    const campaign = await campaignRepository.findById(campaignId, workspaceId);
    if (!campaign) throw new NotFoundError('Campaign');

    await campaign.update({ status: 'sending' });

    const audience = await resolveAudience(workspaceId, campaign);
    if (audience.length === 0) {
      await campaign.update({ status: 'sent', sent_at: new Date(), recipients_count: 0 });
      logger.info({ campaignId, workspaceId }, 'Campaign had no reachable recipients');
      return [];
    }

    await campaignRepository.bulkCreateSends(
      audience.map((a) => ({
        // bulkCreate skips the model's beforeCreate hook, so the ULID is
        // generated here — otherwise every row would share a null PK and
        // ignoreDuplicates would drop all but the first.
        id: generateId(),
        workspace_id: workspaceId,
        campaign_id: campaignId,
        customer_id: a.customer_id,
        channel: campaign.channel,
        recipient: a.recipient,
        status: 'pending',
      })),
    );
    // Count persisted rows rather than trusting audience.length — a retried
    // prepare with a changed audience must not clobber the true recipient total.
    const total = await campaignRepository.countSends(campaignId, workspaceId);
    await campaign.update({ recipients_count: total });

    return campaignRepository.pendingSends(campaignId, workspaceId);
  },

  // Deliver a single recipient. Records the provider message id on
  // success. Re-throws transient failures so the caller (BullMQ) retries;
  // marks permanent failures terminally and does not re-throw.
  async deliverOne(workspaceId, sendId) {
    const existing = await campaignRepository.findSendById(sendId, workspaceId);
    if (!existing) throw new NotFoundError('Campaign send');
    if (existing.status === 'sent' || existing.status === 'failed') return existing; // terminal

    // Atomically claim the row (pending → sending) before touching the
    // provider. With deterministic deliver jobIds there is no true
    // concurrency, so a lost claim means a prior attempt of THIS job already
    // advanced the row — reload and act on its state rather than re-sending.
    const claimed = await campaignRepository.claimSend(sendId, workspaceId);
    if (!claimed) {
      const fresh = await campaignRepository.findSendById(sendId, workspaceId);
      if (!fresh || fresh.status === 'sent' || fresh.status === 'failed') return fresh;
      // else 'sending' left by a crashed prior attempt — fall through and (re)send.
    }

    const send = await campaignRepository.findSendById(sendId, workspaceId);
    const campaign = await campaignRepository.findById(send.campaign_id, workspaceId);
    if (!campaign) throw new NotFoundError('Campaign');
    const customer = send.customer_id ? await Customer.findByPk(send.customer_id) : null;

    const { storeName: name, smsSender } = await loadBranding(workspaceId);
    // Signed, per-customer unsubscribe link (no per-link row). Falls back to a
    // bare link if the send somehow has no customer (e.g. imported recipient).
    const unsubscribeUrl = send.customer_id
      ? `${config.storefrontBaseUrl}/unsubscribe?token=${createUnsubscribeToken(workspaceId, send.customer_id)}`
      : `${config.storefrontBaseUrl}/unsubscribe`;
    const vars = buildVars(customer || { name: '', email: send.recipient }, name, unsubscribeUrl);

    let providerSent = false;
    try {
      let messageId = null;
      if (campaign.channel === 'email') {
        const email = buildCampaignEmail({
          subject: personalize(campaign.subject || '', vars),
          body: personalize(campaign.body, vars),
          storeName: name,
          unsubscribeUrl,
        });
        const result = await sendEmail({ to: send.recipient, ...email });
        messageId = result.messageId;
      } else {
        const result = await sendSms({
          to: send.recipient,
          body: personalize(campaign.body, vars),
          from: smsSender, // per-workspace sender; falls back to platform default
        });
        messageId = result.messageId;
      }
      providerSent = true;

      // Guarded transition — increments sent_count only if the row actually
      // moved to 'sent' (never double-counts under a race).
      const n = await campaignRepository.markSent(sendId, workspaceId, messageId);
      if (n > 0) {
        await Campaign.increment('sent_count', { where: { id: campaign.id, workspace_id: workspaceId } });
      }
      await this.finalizeIfDone(workspaceId, campaign.id);
      return campaignRepository.findSendById(sendId, workspaceId);
    } catch (err) {
      if (providerSent) {
        // The message WAS dispatched; only persistence failed. Force the row
        // terminal so a retry can't re-send the same recipient. Best-effort.
        try {
          const n = await campaignRepository.markSent(sendId, workspaceId, null);
          if (n > 0) {
            await Campaign.increment('sent_count', { where: { id: campaign.id, workspace_id: workspaceId } });
          }
          await this.finalizeIfDone(workspaceId, campaign.id);
        } catch (e) {
          logger.error({ sendId, err: e.message }, 'Persistence failed after a successful dispatch');
        }
        return campaignRepository.findSendById(sendId, workspaceId);
      }
      if (isPermanent(err)) {
        await this.markFailed(workspaceId, sendId, err.message);
        return campaignRepository.findSendById(sendId, workspaceId);
      }
      // Transient provider failure: release the claim so a retry re-claims it.
      await campaignRepository.releaseSend(sendId, workspaceId);
      logger.warn({ sendId, err: err.message }, 'Transient campaign send failure — will retry');
      throw err;
    }
  },

  async markFailed(workspaceId, sendId, errorMessage) {
    // Guarded terminal transition: only counts a recipient as failed once, and
    // never if it already succeeded.
    const n = await campaignRepository.markFailed(sendId, workspaceId, errorMessage);
    if (n === 0) return;
    const send = await campaignRepository.findSendById(sendId, workspaceId);
    await Campaign.increment('failed_count', { where: { id: send.campaign_id, workspace_id: workspaceId } });
    await this.finalizeIfDone(workspaceId, send.campaign_id);
  },

  // A prepare job that exhausts its retries would strand the campaign in
  // 'sending'. Flip it to 'failed' so the operator can re-dispatch.
  async failCampaign(workspaceId, campaignId, reason) {
    const campaign = await campaignRepository.findById(campaignId, workspaceId);
    if (campaign && campaign.status === 'sending') {
      await campaign.update({ status: 'failed' });
      logger.error({ campaignId, reason }, 'Campaign prepare failed — marked failed');
    }
  },

  // Flip the campaign to `sent` once no pending sends remain. Safe under
  // concurrency — the terminal write is idempotent.
  async finalizeIfDone(workspaceId, campaignId) {
    const open = await campaignRepository.countOpenSends(campaignId, workspaceId);
    if (open > 0) return;
    const campaign = await campaignRepository.findById(campaignId, workspaceId);
    if (campaign && campaign.status === 'sending') {
      await campaign.update({ status: 'sent', sent_at: new Date() });
    }
  },

  // Prepare + deliver every recipient in-process. Used by tests and as a
  // fallback when no worker process is running. Production uses the queue.
  async runInline(workspaceId, campaignId) {
    const pending = await this.prepare(workspaceId, campaignId);
    for (const send of pending) {
      try {
        await this.deliverOne(workspaceId, send.id);
      } catch (err) {
        // runInline has no retry budget — a transient error becomes a
        // terminal failure for that recipient.
        await this.markFailed(workspaceId, send.id, err.message);
      }
    }
    return this.summary(workspaceId, campaignId);
  },

  async summary(workspaceId, campaignId) {
    const campaign = await campaignRepository.findById(campaignId, workspaceId);
    return {
      status: campaign.status,
      recipients_count: campaign.recipients_count,
      sent_count: campaign.sent_count,
      failed_count: campaign.failed_count,
    };
  },
};

export const __test = { resolveAudience, buildVars, personalize, isPermanent };
