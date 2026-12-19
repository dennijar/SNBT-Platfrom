import * as Sentry from '@sentry/node';
import { config } from './config';

let initialized = false;

export function initMonitoring() {
  if (initialized || !config.SENTRY_DSN) return;
  Sentry.init({
    dsn: config.SENTRY_DSN,
    environment: config.NODE_ENV,
    tracesSampleRate: config.NODE_ENV === 'production' ? 0.1 : 1,
    // Default SDK tidak mengirim PII; jangan menambahkan token atau data jawaban.
  });
  initialized = true;
}

export function captureException(error: unknown) {
  if (initialized) Sentry.captureException(error);
}
