import type { AppConfig } from './config';

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export function resolveRateLimits(settings: Pick<AppConfig, 'NODE_ENV'>) {
  if (settings.NODE_ENV === 'production') {
    return { auth: 20, session: 60, attempt: 40 };
  }

  // Preview dan E2E membuat banyak sesi dalam satu run. Jangan sampai pengujian
  // development mengunci pengguna preview; batas production tetap ketat.
  return { auth: 100, session: 300, attempt: 200 };
}
