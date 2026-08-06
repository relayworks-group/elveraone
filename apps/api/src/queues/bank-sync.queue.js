import { Queue } from 'bullmq';
import { BankSyncJobSchema } from '@elvera/shared';
import { redis } from '../lib/redis.js';
import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';

export const BANK_SYNC_QUEUE = 'bank-sync';

// Shared producer connection; the worker duplicates its own blocking one.
const bankSyncQueue = new Queue(BANK_SYNC_QUEUE, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 500,
    removeOnFail: 1000,
    attempts: 5,
    // Bank APIs rate-limit and have maintenance windows; back off in minutes,
    // not seconds.
    backoff: { type: 'exponential', delay: 30_000 },
  },
});

// UTC hour bucket, e.g. '2026080703'.
function hourBucket(now = new Date()) {
  return now.toISOString().slice(0, 13).replace(/[-T:]/gu, '');
}

/**
 * Enqueue a sync for one connection.
 *
 * The jobId de-duplicates concurrent requests for the same connection — a
 * merchant mashing "Sync now" queues one job, not six. Two details matter:
 *
 *  - `-` not `:`: BullMQ rejects a custom jobId containing a single colon.
 *  - The hour bucket: without it, the id would collide with the *retained*
 *    completed job (removeOnComplete keeps 500), and every later sync would be
 *    silently dropped as a duplicate — including the periodic sweep.
 */
export async function enqueueBankSync(payload, opts = {}) {
  const data = BankSyncJobSchema.parse(payload);
  return bankSyncQueue.add(data.provider, data, {
    jobId: `banksync-${data.provider}-${data.connection_id}-${data.mode}-${hourBucket()}`,
    ...opts,
  });
}

/**
 * Install the periodic sweep.
 *
 * One scheduler for the whole queue rather than a repeatable job per
 * connection: nothing to clean up when a connection is revoked, and it
 * self-heals if a job is ever lost. The sweep itself decides which connections
 * are due.
 */
export async function scheduleBankSyncSweep() {
  const pattern = config.banking.syncCron;
  if (!pattern || pattern === 'off') {
    logger.info('Bank sync sweep disabled (BANK_SYNC_CRON=off)');
    return null;
  }
  const scheduler = await bankSyncQueue.upsertJobScheduler(
    'bank-sync-sweep',
    { pattern, tz: 'Australia/Sydney' },
    { name: 'sweep', data: {}, opts: { attempts: 1, removeOnComplete: 50 } },
  );
  logger.info({ pattern }, 'Bank sync sweep scheduled');
  return scheduler;
}

export { bankSyncQueue, hourBucket };
