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
import { closeBrowser } from './modules/invoice/pdf/chrome.js';

initSentry();

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.once(sig, () => {
    closeBrowser().finally(() => process.exit(0));
  });
}

const start = async () => {
  // Verify database connection
  await sequelize.authenticate();
  logger.info('Database connected');

  // Verify Redis connection
  await redis.ping();
  logger.info('Redis connected');

  app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.env }, 'Elvera API started');
  });
};

start().catch((err) => {
  logger.fatal(err, 'Failed to start server');
  process.exit(1);
});
