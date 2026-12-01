type SentryModule = typeof import('@sentry/react');

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const release = (import.meta.env.VITE_APP_RELEASE as string | undefined) || 'kuantia@1.0.0';

let initialized = false;
let sentryPromise: Promise<SentryModule> | null = null;
let pendingUserId: string | null | undefined;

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
        release,
        environment: import.meta.env.MODE,
        sendDefaultPii: false,
        tracesSampleRate: 0.05,
      });
      if (pendingUserId !== undefined) {
        Sentry.setUser(pendingUserId ? { id: pendingUserId } : null);
      }
    })
    .catch(() => {
      // Ignore telemetry bootstrap errors
    });
};

export const setObservabilityUser = (userId: string | null) => {
  pendingUserId = userId;
  if (!dsn) return;
  void loadSentry()
    .then((Sentry) => {
      Sentry.setUser(userId ? { id: userId } : null);
    })
    .catch(() => {
      // Ignore telemetry user binding errors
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
