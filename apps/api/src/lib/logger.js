import pino from 'pino';
import { config } from './config.js';

const logger = pino({
  level: config.env === 'test' ? 'silent' : 'info',
  transport:
    config.env === 'development' ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
  redact: {
    // Belt-and-braces. Nothing in the banking code deliberately logs a token,
    // but a stray `logger.info({ conn })` would otherwise dump one. consent_url
    // is included because a Basiq consent link embeds a single-use credential.
    paths: [
      'email',
      'phone',
      'req.headers.authorization',
      'req.headers.cookie',
      'token',
      '*.token',
      'access_token',
      '*.access_token',
      'public_token',
      '*.public_token',
      'token_encrypted',
      '*.token_encrypted',
      'access_token_encrypted',
      '*.access_token_encrypted',
      'consent_url',
      '*.consent_url',
    ],
    censor: '[REDACTED]',
  },
});

export { logger };
