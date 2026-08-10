import { Worker, UnrecoverableError } from 'bullmq';
import { BankSyncJobSchema } from '@elvera/shared';
import { redis } from '../lib/redis.js';
import { logger } from '../lib/logger.js';
import { config } from '../lib/config.js';
import { BANK_SYNC_QUEUE, enqueueBankSync } from './bank-sync.queue.js';
import { bankSyncService } from '../modules/banking/bank-sync.service.js';
import { bankingRepository } from '../modules/banking/banking.repository.js';

const DAY_MS = 86_400_000;

async function processSync(job) {
  const data = BankSyncJobSchema.parse(job.data);
  try {
    return await bankSyncService.syncConnection({
      workspaceId: data.workspace_id,
      provider: data.provider,
      connectionId: data.connection_id,
      mode: data.mode,
    });
  } catch (err) {
    // A revoked consent or a bad request will fail identically on every retry.
    // Escalating immediately stops us burning five attempts over ~25 minutes and
    // gets the "reconnect your bank" prompt in front of the merchant sooner.
    if (err?.retryable === false) {
      const fatal = new UnrecoverableError(err.message);
      // Carry the provider code across — the `failed` hook uses it to decide
      // between 'revoked' (merchant must re-consent) and 'error' (ops issue).
      fatal.code = err.code;
      throw fatal;
    }
    throw err;
  }
}

/**
 * Periodic sweep: enqueue an incremental sync for every active connection whose
 * watermark is stale. The staleness window is one cron interval's worth of
 * grace, so a connection synced moments ago is not re-queued.
 */
async function processSweep() {
  const staleBefore = new Date(Date.now() - DAY_MS / 4); // 6h
  let enqueued = 0;
  for (const provider of ['basiq', 'plaid']) {
    if (provider === 'plaid' && !config.plaid.enabled) continue;
    const connections = await bankingRepository.listSyncable(provider, { staleBefore });
    for (const connection of connections) {
      await enqueueBankSync({
        workspace_id: connection.workspace_id,
        provider,
        connection_id: connection.id,
        mode: 'incremental',
      });
      enqueued += 1;
    }
  }
  logger.info({ enqueued }, 'Bank sync sweep enqueued jobs');
  return { enqueued };
}

/**
 * Start the bank-sync worker. Concurrency is deliberately low: these are
 * third-party APIs with rate limits, and a burst of parallel syncs earns 429s
 * for every workspace at once.
 */
export function createBankSyncWorker() {
  const connection = redis.duplicate();
  const worker = new Worker(
    BANK_SYNC_QUEUE,
    async (job) => (job.name === 'sweep' ? processSweep(job) : processSync(job)),
    { connection, concurrency: 3 },
  );
  const close = worker.close.bind(worker);
  worker.close = async (...args) => {
    await close(...args);
    await connection.quit();
  };

  worker.on('failed', async (job, err) => {
    if (!job || job.name === 'sweep') return;
    logger.warn(
      { jobId: job.id, provider: job.name, attempt: job.attemptsMade, err: err.message },
      'Bank sync job failed',
    );

    const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1) || err instanceof UnrecoverableError;
    if (!exhausted) return;
    try {
      // Record it on the connection so the UI can prompt a reconnect rather
      // than showing a feed that is quietly months out of date.
      await bankSyncService.markConnectionFailed(
        job.data.workspace_id,
        job.data.provider,
        job.data.connection_id,
        err,
      );
    } catch (e) {
      logger.error({ jobId: job.id, err: e.message }, 'Failed to record terminal bank-sync failure');
    }
  });

  worker.on('error', (err) => logger.error({ err: err.message }, 'Bank sync worker error'));

  return worker;
}

export { processSync, processSweep };
