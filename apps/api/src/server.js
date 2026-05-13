import dotenv from 'dotenv';

// Load the correct .env file based on NODE_ENV
const envFile =
  {
    staging: '.env.staging',
    production: '.env.production',
    development: '.env',
  }[process.env.NODE_ENV] || '.env';

dotenv.config({ path: envFile });

// Sentry must initialise before importing the app so it can hook into Node internals
import { initSentry } from './lib/sentry.js';
initSentry();

import { app } from './app.js';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { sequelize } from './db/connection.js';
import { redis } from './lib/redis.js';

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
