import { Worker } from 'bullmq';
import { logger } from '../lib/logger.js';
import { campaignService } from '../modules/campaign/campaign.service.js';
import { bullConnection, QUEUE_NAMES } from './index.js';

/**
 * Campaign-send worker. Delegates the actual fan-out to
 * `campaignService.runSend`, which is idempotent — BullMQ retries on
 * transient failure without double-sending recipients already marked 'sent'.
 */
export function startCampaignWorker() {
  const worker = new Worker(
    QUEUE_NAMES.campaign,
    async (job) => {
      const { workspaceId, campaignId } = job.data;
      logger.info({ jobId: job.id, campaignId }, 'Processing campaign send');
      return campaignService.runSend({ workspaceId, campaignId });
    },
    { connection: bullConnection, concurrency: 5 },
  );

  worker.on('completed', (job) => logger.info({ jobId: job.id }, 'Campaign job completed'));
  worker.on('failed', (job, err) =>
    logger.error({ jobId: job?.id, err: err.message }, 'Campaign job failed'),
  );

  return worker;
}
