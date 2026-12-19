import * as Sentry from '@sentry/react';

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;

export function initMonitoring() {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 1,
    // PII pengiriman default dibiarkan mati; jangan mengirim token atau jawaban ke Sentry.
  });
}

export function captureException(error: unknown) {
  if (dsn) Sentry.captureException(error);
}
