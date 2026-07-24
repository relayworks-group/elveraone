// MUST be first import — populates process.env before any other module reads it.
// ES modules evaluate imports depth-first; loading dotenv inline below the
// other imports is too late, because config.js / sequelize have already
// captured empty env vars by then.
import './env.js';

import { initSentry } from './lib/sentry.js';
import { app } from './app.js';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { sequelize } from './db/connection.js';
import { redis } from './lib/redis.js';

initSentry();

const start = async () => {
  // Verify database connection
  await sequelize.authenticate();
  logger.info('Database connected');

  // Verify Redis connection
  await redis.ping();
  logger.info('Redis connected');

  // Single-process convenience: boot the BullMQ workers inside the API
  // process when RUN_WORKERS=inline (local dev). In staging/prod the workers
  // run as their own process (npm run start:worker:*).
  if (process.env.RUN_WORKERS === 'inline') {
    const [{ startCampaignWorker }, { startDripWorker }] = await Promise.all([
      import('./queues/campaign.worker.js'),
      import('./queues/drip.worker.js'),
    ]);
    startCampaignWorker();
    startDripWorker();
    logger.info('BullMQ workers started inline (RUN_WORKERS=inline)');
  }

  app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.env }, 'Elvera API started');
  });
};

start().catch((err) => {
  logger.fatal(err, 'Failed to start server');
  process.exit(1);
});
