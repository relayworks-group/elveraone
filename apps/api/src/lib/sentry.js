import { config } from './config.js';

let initialized = false;
let SentryRef = null;

export async function initSentry() {
  if (initialized) return SentryRef;
  if (!config.sentry.dsn) return null;

  try {
    const Sentry = await import('@sentry/node');
    Sentry.init({
      dsn: config.sentry.dsn,
      environment: process.env.SENTRY_ENVIRONMENT || config.env,
      release: process.env.SENTRY_RELEASE || undefined,
      tracesSampleRate: config.env === 'production' ? 0.1 : 0.5,
    });
    SentryRef = Sentry;
    initialized = true;
    return Sentry;
  } catch (err) {
    console.warn('[sentry] DSN set but @sentry/node is not installed:', err.message);
    return null;
  }
}

export function getSentry() {
  return SentryRef;
}
