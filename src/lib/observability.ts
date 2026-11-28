type SentryModule = typeof import('@sentry/react');

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;

let initialized = false;
let sentryPromise: Promise<SentryModule> | null = null;

const loadSentry = (): Promise<SentryModule> => {
  if (!sentryPromise) {
    sentryPromise = import('@sentry/react');
  }
  return sentryPromise;
};

export const initObservability = () => {
  if (initialized || !dsn) return;
  initialized = true;
  void loadSentry()
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: import.meta.env.MODE,
        sendDefaultPii: false,
        tracesSampleRate: 0.05,
      });
    })
    .catch(() => {
      // Ignore telemetry bootstrap errors
    });
};

export const captureClientException = (error: unknown, context?: Record<string, unknown>) => {
  if (dsn) {
    void loadSentry()
      .then((Sentry) => {
        Sentry.captureException(error, { extra: context });
      })
      .catch(() => {
        // Ignore telemetry capture errors
      });
    return;
  }
  if (import.meta.env.DEV) {
    console.error('[captureClientException]', error, context);
  }
};
