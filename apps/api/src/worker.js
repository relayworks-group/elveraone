// Background worker process. Runs the BullMQ workers that share the API
// codebase but live outside the request/response cycle (campaign sends,
// and future email/sms/basiq queues). Deployed as a separate systemd
// unit from the API — see infra/runbooks.

// MUST be first import — populates process.env before any other module
// reads it (mirrors server.js).
import './env.js';

import { initSentry } from './lib/sentry.js';
import { logger } from './lib/logger.js';
import { sequelize } from './db/connection.js';
import { redis } from './lib/redis.js';
import { createCampaignWorker } from './queues/campaign.worker.js';
import { createOnboardingWorker } from './queues/onboarding.worker.js';
import { createBankSyncWorker } from './queues/bank-sync.worker.js';
import { scheduleBankSyncSweep } from './queues/bank-sync.queue.js';

initSentry();

const start = async () => {
  await sequelize.authenticate();
  logger.info('Worker: database connected');
  await redis.ping();
  logger.info('Worker: Redis connected');

  const workers = [createCampaignWorker(), createOnboardingWorker(), createBankSyncWorker()];
  // Idempotent — re-installing the same scheduler on every boot is a no-op.
  await scheduleBankSyncSweep();
  logger.info({ queues: ['campaigns', 'onboarding', 'bank-sync'] }, 'Elvera worker started');

  const shutdown = async () => {
    logger.info('Worker shutting down');
    await Promise.allSettled(workers.map((w) => w.close()));
    process.exit(0);
  };
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, shutdown);
};

start().catch((err) => {
  logger.fatal(err, 'Failed to start worker');
  process.exit(1);
});
