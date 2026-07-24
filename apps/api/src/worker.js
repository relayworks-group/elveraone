// Separate worker process — consumes the BullMQ queues (campaign sends,
// onboarding drip). Boot mirrors server.js: env first, then DB + Redis.
// Run alongside the API with `npm run dev:worker`, or inline in the API for
// single-process local dev via RUN_WORKERS=inline.
import './env.js';

import { initSentry } from './lib/sentry.js';
import { logger } from './lib/logger.js';
import { sequelize } from './db/connection.js';
import { startCampaignWorker } from './queues/campaign.worker.js';
import { startDripWorker } from './queues/drip.worker.js';

initSentry();

const start = async () => {
  await sequelize.authenticate();
  logger.info('Worker: database connected');

  const workers = [startCampaignWorker(), startDripWorker()];
  logger.info({ count: workers.length }, 'Elvera workers started');

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down workers');
    await Promise.allSettled(workers.map((w) => w.close()));
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

start().catch((err) => {
  logger.fatal(err, 'Failed to start workers');
  process.exit(1);
});
