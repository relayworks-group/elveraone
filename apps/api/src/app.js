import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { globalRateLimiter } from './middleware/rate-limit.js';
import { authorize } from './middleware/authorize.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { router } from './routes.js';
import { stripeWebhookRouter } from './modules/webhooks/stripe.routes.js';
import { twilioWebhookRouter } from './modules/webhooks/twilio.routes.js';
import { sequelize } from './db/connection.js';
import { redis } from './lib/redis.js';

const app = express();

app.set('trust proxy', 'loopback');

// 1. Security headers
app.use(helmet());

// 2. CORS
app.use(
  cors({
    origin: config.corsAllowlist,
    credentials: true,
  }),
);

// 3. Cookie parser
app.use(cookieParser(config.cookieSecret));

// 4. Webhook routes (raw body) — mount BEFORE express.json() so the
//    Stripe handler can verify the signature against the byte-for-byte
//    request body. The router applies express.raw() per-route. Mounted
//    here also means the global authorize middleware (step 10) never
//    sees these routes — webhooks are unauthenticated by design and
//    rely on signature verification instead.
app.use('/v1/webhooks', stripeWebhookRouter);
app.use('/v1/webhooks', twilioWebhookRouter);

// 5. Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// 6. Request logging
app.use(
  pinoHttp({
    logger,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  }),
);

// 7. Global rate limiter
app.use(globalRateLimiter);

// 8. Health check — exercises DB and Redis so a 200 actually means we can serve traffic
app.get('/health', async (_req, res) => {
  const started = Date.now();
  const checks = { db: 'unknown', redis: 'unknown' };

  const [dbResult, redisResult] = await Promise.allSettled([sequelize.query('SELECT 1'), redis.ping()]);
  checks.db = dbResult.status === 'fulfilled' ? 'ok' : 'down';
  checks.redis = redisResult.status === 'fulfilled' && redisResult.value === 'PONG' ? 'ok' : 'down';

  const allOk = checks.db === 'ok' && checks.redis === 'ok';
  res.status(allOk ? 200 : 503).json({
    status: allOk ? 'ok' : 'degraded',
    env: config.env,
    checks,
    durationMs: Date.now() - started,
  });
});

// 9. Liveness ping (public, pre-auth) — used by smoke tests and deploy gates
app.get('/v1/ping', (_req, res) => {
  res.json({ pong: true, ts: new Date().toISOString() });
});

// 10. RBAC — authenticate, resolve workspace, check permissions (global)
app.use('/v1', authorize);

// 11. API routes
app.use('/v1', router);

// 12. 404 handler
app.use(notFoundHandler);

// 13. Error handler
app.use(errorHandler);

export { app };
