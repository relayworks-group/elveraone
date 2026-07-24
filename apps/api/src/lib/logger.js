import pino from 'pino';
import { config } from './config.js';

const logger = pino({
  level: config.env === 'test' ? 'silent' : 'info',
  transport:
    config.env === 'development' ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
  redact: {
    paths: ['email', 'phone', 'req.headers.authorization', 'req.headers.cookie'],
    censor: '[REDACTED]',
  },
});

export { logger };
