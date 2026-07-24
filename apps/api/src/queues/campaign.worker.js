import { Worker } from 'bullmq';
import { CampaignPrepareJobSchema, CampaignDeliverJobSchema } from '@elvera/shared';
import { redis } from '../lib/redis.js';
import { logger } from '../lib/logger.js';
import { CAMPAIGN_QUEUE, enqueueCampaignDeliver } from './campaign.queue.js';
import { campaignSendService } from '../modules/campaign/campaign-send.service.js';

async function processPrepare(job) {
  const { workspace_id, campaign_id } = CampaignPrepareJobSchema.parse(job.data);
  const pending = await campaignSendService.prepare(workspace_id, campaign_id);
  // Fan out one deliver job per recipient — each retries independently.
  for (const send of pending) {
    await enqueueCampaignDeliver({ workspace_id, campaign_id, send_id: send.id });
  }
  logger.info({ campaign_id, recipients: pending.length }, 'Campaign prepared, deliver jobs enqueued');
  return { recipients: pending.length };
}

async function processDeliver(job) {
  const { workspace_id, send_id } = CampaignDeliverJobSchema.parse(job.data);
  await campaignSendService.deliverOne(workspace_id, send_id);
}

/**
 * Start the campaign worker. Uses a dedicated (duplicated) Redis
 * connection because BullMQ workers block on the queue. Returns the
 * Worker so the bootstrap can close it on shutdown.
 */
export function createCampaignWorker() {
  // Dedicated (duplicated) blocking connection. Wrap close() so it is quit
  // alongside the worker — otherwise it leaks on every shutdown/reload.
  const connection = redis.duplicate();
  const worker = new Worker(
    CAMPAIGN_QUEUE,
    async (job) => (job.name === 'prepare' ? processPrepare(job) : processDeliver(job)),
    { connection, concurrency: 5 },
  );
  const close = worker.close.bind(worker);
  worker.close = async (...args) => {
    await close(...args);
    await connection.quit();
  };

  worker.on('failed', async (job, err) => {
    if (!job) return;
    logger.warn(
      { jobId: job.id, name: job.name, attempt: job.attemptsMade, err: err.message },
      'Campaign job failed',
    );
    const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1);
    if (!exhausted) return;
    try {
      if (job.name === 'deliver') {
        // Out of retries on a deliver job → record the recipient as failed.
        const { workspace_id, send_id } = job.data;
        await campaignSendService.markFailed(workspace_id, send_id, err.message);
      } else if (job.name === 'prepare') {
        // A prepare that never succeeds would otherwise strand the campaign in
        // 'sending' forever — mark it failed so it can be re-dispatched.
        const { workspace_id, campaign_id } = job.data;
        await campaignSendService.failCampaign(workspace_id, campaign_id, err.message);
      }
    } catch (e) {
      logger.error({ jobId: job.id, err: e.message }, 'Failed to record terminal campaign failure');
    }
  });

  worker.on('error', (err) => logger.error({ err: err.message }, 'Campaign worker error'));

  return worker;
}
