import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';

/**
 * Map a raw Sequelize error to something the client can act on. Without this,
 * a SequelizeValidationError or constraint failure bubbles up as a 500 with
 * the cryptic default message `"Validation error"` — which has caused real
 * confusion (see the products SKU-collision case).
 *
 * Service code that wants a specific message (e.g. "A product with SKU X
 * already exists") should still catch + rethrow as a ConflictError; this is
 * the safety net for the rest.
 */
function mapSequelizeError(err) {
  if (!err?.name?.startsWith?.('Sequelize')) return null;

  switch (err.name) {
    case 'SequelizeUniqueConstraintError': {
      const fields = err.fields || {};
      const field = Object.keys(fields).join(', ') || 'value';
      return {
        statusCode: 409,
        code: 'conflict',
        message: `A row with the same ${field} already exists`,
      };
    }
    case 'SequelizeForeignKeyConstraintError': {
      return {
        statusCode: 422,
        code: 'foreign_key_violation',
        message: `Referenced ${err.fields?.[0] || 'record'} does not exist`,
      };
    }
    case 'SequelizeValidationError': {
      const details = (err.errors || []).map((e) => ({ path: e.path, message: e.message }));
      return {
        statusCode: 422,
        code: 'validation_error',
        message: details[0]?.message || 'Invalid data',
        details: { items: details },
      };
    }
    case 'SequelizeDatabaseError': {
      // Almost always a programmer bug (bad column, type mismatch). Log + 500.
      return null;
    }
    default:
      return null;
  }
}

/**
 * Central error handler. Maps known errors to structured JSON.
 * Never leaks stack traces in production.
 */
export const errorHandler = (err, _req, res, _next) => {
  const mapped = mapSequelizeError(err);
  const statusCode = mapped?.statusCode || err.statusCode || 500;
  const code = mapped?.code || err.code || 'internal_error';
  const baseMessage = mapped?.message || err.message;
  const message = statusCode === 500 && config.env === 'production' ? 'Internal server error' : baseMessage;
  const details = mapped?.details || err.details;

  if (statusCode >= 500) {
    logger.error(err, 'Unhandled error');
  }

  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details && { details }),
    },
  });
};
