import { Queue } from 'bullmq';
import { CampaignPrepareJobSchema, CampaignDeliverJobSchema } from '@elvera/shared';
import { redis } from '../lib/redis.js';

export const CAMPAIGN_QUEUE = 'campaigns';

// Shared connection for producing jobs. Workers get their own (blocking)
// connection — see campaign.worker.js.
const campaignQueue = new Queue(CAMPAIGN_QUEUE, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 1000,
    removeOnFail: 5000,
    backoff: { type: 'exponential', delay: 5000 },
  },
});

/**
 * Enqueue the prepare step: resolve the audience and fan out deliver
 * jobs. `opts.delay` (ms) schedules a future send.
 */
export async function enqueueCampaignPrepare(payload, opts = {}) {
  const data = CampaignPrepareJobSchema.parse(payload);
  return campaignQueue.add('prepare', data, { attempts: 3, ...opts });
}

/**
 * Enqueue a single-recipient deliver job. The jobId is derived from the send
 * row so BullMQ de-duplicates: if a prepare job retries and re-fans-out, the
 * already-queued/completed deliver jobs are ignored rather than double-sent.
 */
export async function enqueueCampaignDeliver(payload, opts = {}) {
  const data = CampaignDeliverJobSchema.parse(payload);
  // Use '-' not ':' as the separator: BullMQ rejects a single-colon custom
  // jobId ("Custom Id cannot contain :"), which would fail the deliver fan-out
  // and strand the campaign in 'sending'.
  return campaignQueue.add('deliver', data, { attempts: 5, jobId: `deliver-${data.send_id}`, ...opts });
}

export { campaignQueue };
