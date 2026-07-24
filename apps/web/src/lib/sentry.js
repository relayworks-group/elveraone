let initialized = false;
let SentryRef = null;

export async function initSentry() {
  if (initialized) return SentryRef;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return null;

  try {
    const Sentry = await import('@sentry/react');
    Sentry.init({
      dsn,
      environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
      release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
      integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration()],
      tracesSampleRate: import.meta.env.MODE === 'production' ? 0.1 : 0.5,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 1.0,
    });
    SentryRef = Sentry;
    initialized = true;
    return Sentry;
  } catch (err) {
    console.warn('[sentry] failed to initialise:', err.message);
    return null;
  }
}

export function getSentry() {
  return SentryRef;
}
