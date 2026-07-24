import { renderTemplate } from '@elvera/shared';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { sendEmail } from '../../integrations/email/index.js';
import { sendSms } from '../../integrations/sms/index.js';
import { buildCampaignEmail } from '../../emails/campaign.js';
import { segmentService } from '../crm/segment.service.js';
import { customerRepository } from '../crm/customer.repository.js';
import { campaignRepository, encodeCursor } from './campaign.repository.js';
import { signUnsubscribeToken, buildUnsubscribeUrl } from './unsubscribe.service.js';

// A campaign can only be edited or (re)sent from one of these states.
const EDITABLE_STATUSES = ['draft', 'scheduled', 'failed'];

export const campaignService = {
  async list(workspaceId, query) {
    const { q, channel, status, cursor, limit } = query;
    const rows = await campaignRepository.list(workspaceId, { q, channel, status, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await campaignRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Campaign');
    return row;
  },

  async create(workspaceId, data) {
    if (data.segment_id) await segmentService.getById(workspaceId, data.segment_id); // 404 if bad segment
    const status = data.scheduled_at ? 'scheduled' : 'draft';
    return campaignRepository.create({ ...data, workspace_id: workspaceId, status });
  },

  async update(workspaceId, id, data) {
    const existing = await this.getById(workspaceId, id);
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      throw new ConflictError('A campaign that is sending or already sent cannot be edited');
    }
    if (data.segment_id) await segmentService.getById(workspaceId, data.segment_id);

    const next = { ...data };
    if (data.scheduled_at !== undefined) next.status = data.scheduled_at ? 'scheduled' : 'draft';

    await campaignRepository.update(id, workspaceId, next);
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    await this.getById(workspaceId, id); // ownership check
    // Soft-delete is safe at any status: if a send is genuinely in flight,
    // the worker simply finds no campaign and the job ends without effect.
    await campaignRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  /**
   * Kick off a send. `test_to` short-circuits to a single preview send
   * without touching campaign status or the audience. Otherwise the campaign
   * flips to 'sending' and the work is dispatched — inline in tests, onto the
   * BullMQ queue in dev/prod.
   */
  async send(workspaceId, id, opts = {}) {
    const campaign = await this.getById(workspaceId, id);
    if (opts.test_to) return this.testSend(workspaceId, campaign, opts.test_to);

    if (campaign.status === 'sent') throw new ConflictError('Campaign has already been sent');
    if (campaign.status === 'cancelled') throw new ConflictError('Campaign was cancelled');
    // draft | scheduled | failed | sending → (re)dispatch. runSend is
    // idempotent and the fixed jobId dedupes, so re-sending a campaign that
    // got stuck in 'sending' (e.g. no worker was running) recovers it safely.

    await campaignRepository.update(id, workspaceId, { status: 'sending' });
    try {
      await dispatchSend(workspaceId, id);
    } catch (err) {
      // Enqueue failed — revert so the campaign isn't stranded in 'sending'
      // and can be edited/re-sent.
      await campaignRepository.update(id, workspaceId, { status: 'draft' });
      throw err;
    }
    return this.getById(workspaceId, id);
  },

  async listSends(workspaceId, id, query) {
    await this.getById(workspaceId, id); // ownership check
    const { status, cursor, limit } = query;
    const rows = await campaignRepository.listSends(workspaceId, id, { status, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  /**
   * The actual fan-out. Called by the BullMQ worker (dev/prod) or inline
   * (tests). Idempotent: a customer already marked 'sent' is not re-sent, so
   * replaying the job never double-sends or double-counts.
   */
  async runSend({ workspaceId, campaignId }) {
    const campaign = await campaignRepository.findById(campaignId, workspaceId);
    if (!campaign) throw new NotFoundError('Campaign');

    try {
      const audience = await resolveAudience(workspaceId, campaign);
      let sent = 0;
      let failed = 0;
      let skipped = 0;

      for (const customer of audience) {
        const outcome = await deliverToCustomer(workspaceId, campaign, customer);
        if (outcome === 'sent') sent += 1;
        else if (outcome === 'failed') failed += 1;
        else skipped += 1;
      }

      const finalStatus = sent === 0 && failed > 0 ? 'failed' : 'sent';
      await campaignRepository.update(campaignId, workspaceId, {
        status: finalStatus,
        recipients_count: audience.length,
        sent_count: sent,
        failed_count: failed,
      });
      logger.info(
        { campaignId, recipients: audience.length, sent, failed, skipped },
        'Campaign send complete',
      );
      return { recipients: audience.length, sent, failed, skipped };
    } catch (err) {
      await campaignRepository.update(campaignId, workspaceId, { status: 'failed' });
      logger.error({ campaignId, err: err.message }, 'Campaign send failed');
      throw err;
    }
  },

  async testSend(workspaceId, campaign, testTo) {
    const preview = { id: 'test', name: 'Preview Customer', email: testTo, phone: testTo, company: '' };
    if (campaign.channel === 'email') {
      await sendCampaignEmail(workspaceId, campaign, { ...preview, id: 'test-preview' }, testTo);
    } else {
      await sendSms({ to: testTo, body: renderTemplate(campaign.body || '', preview) });
    }
    return { test: true, to: testTo };
  },
};

// ── Internal helpers ──

async function dispatchSend(workspaceId, campaignId) {
  // Tests run the fan-out synchronously so assertions can inspect the
  // resulting send rows without a worker process. Dev/prod enqueue onto
  // BullMQ (lazy-imported so the test process never opens a queue connection).
  if (config.env === 'test') {
    return campaignService.runSend({ workspaceId, campaignId });
  }
  const { enqueueCampaignSend } = await import('../../queues/index.js');
  await enqueueCampaignSend(workspaceId, campaignId);
}

async function resolveAudience(workspaceId, campaign) {
  if (!campaign.segment_id) return customerRepository.listAll(workspaceId);
  let segment;
  try {
    segment = await segmentService.getById(workspaceId, campaign.segment_id);
  } catch {
    return []; // segment was deleted — empty audience
  }
  return segmentService.resolveMembers(workspaceId, segment);
}

async function deliverToCustomer(workspaceId, campaign, customer) {
  const channel = campaign.channel;

  // Respect opt-out and require a usable address for the channel.
  if (channel === 'email' && (customer.unsubscribed_at || !customer.email)) {
    await markSkipped(workspaceId, campaign, customer);
    return 'skipped';
  }
  if (channel === 'sms' && (customer.sms_unsubscribed_at || !customer.phone)) {
    await markSkipped(workspaceId, campaign, customer);
    return 'skipped';
  }

  // Idempotency — never re-send a recipient that already succeeded.
  const existing = await campaignRepository.findSend(campaign.id, customer.id);
  if (existing && existing.status === 'sent') return 'sent';

  try {
    const messageId =
      channel === 'email'
        ? await sendCampaignEmail(workspaceId, campaign, customer, customer.email)
        : await sendSms({ to: customer.phone, body: renderTemplate(campaign.body || '', customer) }).then(
            (r) => r.messageId,
          );
    await campaignRepository.upsertSend({
      workspace_id: workspaceId,
      campaign_id: campaign.id,
      customer_id: customer.id,
      channel,
      status: 'sent',
      provider_message_id: messageId || null,
      error: null,
      sent_at: new Date(),
    });
    return 'sent';
  } catch (err) {
    await campaignRepository.upsertSend({
      workspace_id: workspaceId,
      campaign_id: campaign.id,
      customer_id: customer.id,
      channel,
      status: 'failed',
      error: String(err.message || 'send failed').slice(0, 500),
    });
    return 'failed';
  }
}

async function sendCampaignEmail(workspaceId, campaign, customer, to) {
  const token = signUnsubscribeToken({
    customer_id: customer.id,
    workspace_id: workspaceId,
    channel: 'email',
  });
  const { subject, html, text } = buildCampaignEmail({
    subject: renderTemplate(campaign.subject || campaign.name, customer),
    bodyHtml: renderTemplate(campaign.body || '', customer),
    unsubscribeUrl: buildUnsubscribeUrl(token),
  });
  // Marketing sends want open/click tracking (unlike transactional email).
  const { messageId } = await sendEmail({ to, subject, html, text, trackClicks: true, trackOpens: true });
  return messageId;
}

async function markSkipped(workspaceId, campaign, customer) {
  await campaignRepository.upsertSend({
    workspace_id: workspaceId,
    campaign_id: campaign.id,
    customer_id: customer.id,
    channel: campaign.channel,
    status: 'skipped',
    error: null,
  });
}
