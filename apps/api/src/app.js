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

const app = express();

app.set('trust proxy', 'loopback');

// 1. Security headers
app.use(helmet());

// 2. CORS
app.use(cors({
  origin: config.corsAllowlist,
  credentials: true,
}));

// 3. Cookie parser
app.use(cookieParser(config.cookieSecret));

// 4. Webhook routes (raw body) — mount before express.json()
// TODO: app.use('/v1/webhooks', webhookRouter);

// 5. Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// 6. Request logging
app.use(pinoHttp({
  logger,
  redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
}));

// 7. Global rate limiter
app.use(globalRateLimiter);

// 8. Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', env: config.env });
});

// 9. RBAC — authenticate, resolve workspace, check permissions (global)
app.use('/v1', authorize);

// 10. API routes
app.use('/v1', router);

// 10. 404 handler
app.use(notFoundHandler);

// 11. Error handler
app.use(errorHandler);

export { app };
