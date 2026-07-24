import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { createSendgridAdapter } from './adapters/sendgrid.js';
import { createPostmarkAdapter } from './adapters/postmark.js';
import { createSesAdapter } from './adapters/ses.js';
import { createSmtpAdapter } from './adapters/smtp.js';
import { createNoopAdapter } from './adapters/noop.js';

// Provider abstraction. Switching providers is a config change
// (EMAIL_PROVIDER): each adapter exposes the same `send(options) →
// { messageId }` contract. Adapters are created lazily and memoised so we
// pay init (SDK client, API-key check) once, on first send.
const factories = {
  sendgrid: createSendgridAdapter,
  postmark: createPostmarkAdapter,
  ses: createSesAdapter,
  smtp: createSmtpAdapter,
  noop: createNoopAdapter,
};

const cache = new Map();

/** Resolve the active provider name from config. Test env always no-ops. */
export function resolveProvider() {
  if (config.env === 'test') return 'noop';
  const p = config.email.provider;
  if (factories[p]) return p;
  logger.warn({ provider: p }, `Unknown EMAIL_PROVIDER "${p}" — falling back to smtp`);
  return 'smtp';
}

function getAdapter(name) {
  if (!cache.has(name)) {
    cache.set(name, factories[name]());
    logger.info({ provider: name, from: config.email.fromAddress }, 'Email adapter initialized');
  }
  return cache.get(name);
}

/**
 * Send an email through the configured provider. Errors are logged and
 * re-thrown — callers that don't want to block on email failure should
 * wrap in their own try/catch.
 *
 * `trackClicks: false` / `trackOpens: false` are honoured by the SendGrid
 * and Postmark adapters (transactional mail with one-time-token links).
 *
 * @param {{ to: string, subject: string, html: string, text?: string,
 *           attachments?: Array<{ content: Buffer|string, filename: string, contentType?: string }>,
 *           trackClicks?: boolean, trackOpens?: boolean }} options
 * @returns {Promise<{ messageId: string|null }>}
 */
export async function sendEmail(options) {
  const { to, subject } = options;
  const provider = resolveProvider();
  try {
    const adapter = getAdapter(provider);
    const { messageId } = await adapter.send(options);
    logger.info({ to, subject, provider, messageId }, 'Email sent');
    return { messageId: messageId || null };
  } catch (err) {
    // SendGrid surfaces the actual error body on response.body for 4xx/5xx.
    const sgBody = err.response?.body;
    logger.error({ to, subject, provider, err: err.message, sgBody }, 'Failed to send email');
    throw err;
  }
}

export const __test = { factories, resolveProvider, getAdapter };
