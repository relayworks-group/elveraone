import { NotFoundError, ValidationError, ConflictError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { campaignRepository, encodeCursor } from './campaign.repository.js';
import { enqueueCampaignPrepare } from '../../queues/campaign.queue.js';

const { CustomerSegment } = db;

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    name: r.name,
    channel: r.channel,
    trigger: r.trigger,
    status: r.status,
    segment_id: r.segment_id,
    subject: r.subject,
    body: r.body,
    scheduled_for: r.scheduled_for,
    sent_at: r.sent_at,
    recipients_count: r.recipients_count,
    sent_count: r.sent_count,
    failed_count: r.failed_count,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

// A campaign may target a saved segment; validate ownership so a body
// can't reference another workspace's segment.
async function assertSegment(workspaceId, segmentId) {
  if (!segmentId) return;
  const seg = await CustomerSegment.findOne({ where: { id: segmentId, workspace_id: workspaceId } });
  if (!seg) throw new ValidationError('Segment not found in this workspace');
}

export const campaignService = {
  async list(workspaceId, query) {
    const { limit } = query;
    const rows = await campaignRepository.list(workspaceId, query);
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data: data.map(project), next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await campaignRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Campaign');
    return project(row);
  },

  async create(workspaceId, data, ctx = {}) {
    await assertSegment(workspaceId, data.segment_id);
    const row = await campaignRepository.create({
      workspace_id: workspaceId,
      name: data.name,
      channel: data.channel,
      trigger: data.trigger || 'manual',
      segment_id: data.segment_id ?? null,
      subject: data.subject ?? null,
      body: data.body,
      scheduled_for: data.scheduled_for ?? null,
      created_by_user_id: ctx.userId || null,
    });
    return project(row);
  },

  async update(workspaceId, id, data) {
    const existing = await campaignRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Campaign');
    if (existing.status === 'sending') {
      throw new ConflictError('Cannot edit a campaign while it is sending');
    }
    if (data.segment_id !== undefined) await assertSegment(workspaceId, data.segment_id);

    const next = {};
    for (const key of ['name', 'channel', 'trigger', 'segment_id', 'subject', 'body', 'scheduled_for']) {
      if (data[key] !== undefined) next[key] = data[key];
    }
    await campaignRepository.update(id, workspaceId, next);
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await campaignRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Campaign');
    await campaignRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  // Dispatch: validate the campaign is sendable, then hand off to the
  // BullMQ worker. A future `scheduled_for` enqueues a delayed prepare
  // job and parks the campaign in `scheduled`; otherwise it sends now.
  async send(workspaceId, id) {
    const campaign = await campaignRepository.findById(id, workspaceId);
    if (!campaign) throw new NotFoundError('Campaign');
    if (campaign.status === 'sending') {
      throw new ConflictError('Campaign is already sending');
    }
    // A finished campaign must not be re-dispatched: prepare() would flip it
    // back to 'sending' but every recipient already has a terminal send row,
    // so no deliver job runs to finalize it and it hangs in 'sending'.
    if (campaign.status === 'sent') {
      throw new ConflictError('Campaign has already been sent');
    }
    if (campaign.trigger !== 'manual' && campaign.trigger !== 'all_customers') {
      throw new ValidationError('Only one-off campaigns can be sent directly');
    }
    if (campaign.channel === 'email' && !campaign.subject) {
      throw new ValidationError('Email campaigns need a subject before sending');
    }

    const when = campaign.scheduled_for ? new Date(campaign.scheduled_for).getTime() : 0;
    const delay = Math.max(0, when - Date.now());
    const nextStatus = delay > 0 ? 'scheduled' : 'sending';

    // Atomically claim the dispatch so a double-click / concurrent call can't
    // enqueue two prepare jobs (which would fan out to every recipient twice).
    const claimed = await campaignRepository.claimForDispatch(id, workspaceId, nextStatus);
    if (!claimed) throw new ConflictError('Campaign is already being dispatched');

    try {
      await enqueueCampaignPrepare({ workspace_id: workspaceId, campaign_id: id }, { delay });
    } catch (err) {
      // Roll the claim back so the operator can retry rather than being stuck.
      await campaignRepository.update(id, workspaceId, { status: 'failed' });
      throw err;
    }

    return this.getById(workspaceId, id);
  },
};
