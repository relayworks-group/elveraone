import { Queue } from 'bullmq';
import { config } from '../lib/config.js';
import { ONBOARDING_STEPS } from '../emails/onboarding.js';

// Dedicated BullMQ connection options. BullMQ manages its own connections
// (blocking commands for workers), so we give it a config object rather than
// sharing the app's ioredis client. `maxRetriesPerRequest: null` is required
// by BullMQ.
export const bullConnection = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  db: config.redis.db,
  maxRetriesPerRequest: null,
};

export const QUEUE_NAMES = {
  campaign: 'campaign-send',
  drip: 'onboarding-drip',
};

// Producer handles. Importing this module opens Redis connections, so the
// API only imports it lazily (and never in the test env — see the callers).
export const campaignQueue = new Queue(QUEUE_NAMES.campaign, { connection: bullConnection });
export const dripQueue = new Queue(QUEUE_NAMES.drip, { connection: bullConnection });

/** Enqueue a campaign fan-out. jobId keyed by campaign so re-sends dedupe.
 * BullMQ forbids ':' in custom job ids, so ids use '-' separators. */
export async function enqueueCampaignSend(workspaceId, campaignId) {
  return campaignQueue.add(
    'send',
    { workspaceId, campaignId },
    {
      jobId: `campaign-send-${campaignId}`,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: true,
      removeOnFail: 500,
    },
  );
}

export function dripJobId(userId, step) {
  // BullMQ custom job ids cannot contain ':'.
  return `drip-${userId}-${step}`;
}

/**
 * Schedule the onboarding drip as a series of delayed jobs, one per step.
 * Deterministic jobIds make the whole sequence cancellable later.
 */
export async function enqueueOnboardingDrip({ userId, email, name }) {
  for (const step of ONBOARDING_STEPS) {
    await dripQueue.add(
      'onboarding',
      { userId, email, name, step: step.key },
      {
        jobId: dripJobId(userId, step.key),
        delay: step.delayMs,
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }
}

/**
 * Cancel any pending drip jobs for a user — called when they complete
 * onboarding or upgrade, so we stop nudging them.
 */
export async function cancelOnboardingDrip(userId) {
  for (const step of ONBOARDING_STEPS) {
    const job = await dripQueue.getJob(dripJobId(userId, step.key));
    if (job) {
      try {
        await job.remove();
      } catch {
        // Job may have already run or been removed — nothing to cancel.
      }
    }
  }
}
