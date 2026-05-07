import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';

/**
 * Central error handler. Maps known errors to structured JSON.
 * Never leaks stack traces in production.
 */
export const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'internal_error';
  const message = statusCode === 500 && config.env === 'production'
    ? 'Internal server error'
    : err.message;

  if (statusCode >= 500) {
    logger.error(err, 'Unhandled error');
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(err.details && { details: err.details }),
    },
  });
};
