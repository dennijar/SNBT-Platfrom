import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AppConfig } from '../config';
import { clearSessionCookies, createRequireAuth, getAuth, setSessionCookies } from '../auth';
import type { Services } from '../drivers/types';
import { HttpError, sendError } from '../http';
import { loginSchema, registerSchema } from '../../shared/validation';
import { RATE_LIMIT_WINDOW_MS, resolveRateLimits } from '../rate-limit';

function isUnauthorized(error: unknown) {
  return error instanceof HttpError && error.status === 401;
}

export function createAuthRouter(services: Services, settings: AppConfig) {
  const router = Router();
  const limits = resolveRateLimits(settings);
  const authLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: limits.auth,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new HttpError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan. Coba lagi nanti.')),
  });
  const sessionLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: limits.session,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new HttpError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan sesi. Coba lagi nanti.')),
  });

  router.post('/login', authLimiter, async (req, res) => {
    if (services.driverName === 'memory' && !settings.ALLOW_DEV_AUTH) {
      throw new HttpError(403, 'DEV_AUTH_DISABLED', 'Login development dinonaktifkan.');
    }
    const input = loginSchema.parse(req.body);
    const session = await services.auth.signIn(input.email, input.password);
    setSessionCookies(res, session, settings);
    res.json({ user: session.user });
  });

  router.post('/register', authLimiter, async (req, res) => {
    if (services.driverName === 'memory' && !settings.ALLOW_DEV_AUTH) {
      throw new HttpError(403, 'DEV_AUTH_DISABLED', 'Pendaftaran development dinonaktifkan.');
    }
    const input = registerSchema.parse(req.body);
    const result = await services.auth.signUp(input);
    if (result.session) setSessionCookies(res, result.session, settings);
    res.status(201).json({ user: result.user, requiresEmailConfirmation: result.requiresEmailConfirmation });
  });

  // Inisialisasi SPA tidak boleh menghasilkan 401/normal refresh attempt ketika
  // memang belum ada cookie. Endpoint ini juga memutar refresh token bila perlu.
  router.post('/session', sessionLimiter, async (req, res) => {
    const accessToken = typeof req.cookies?.snbt_access === 'string' ? req.cookies.snbt_access : '';
    const refreshToken = typeof req.cookies?.snbt_refresh === 'string' ? req.cookies.snbt_refresh : '';

    if (accessToken) {
      try {
        const user = await services.auth.getUser(accessToken);
        res.json({ user });
        return;
      } catch (error) {
        if (!isUnauthorized(error)) throw error;
      }
    }

    if (refreshToken) {
      try {
        const session = await services.auth.refreshSession(refreshToken);
        setSessionCookies(res, session, settings);
        res.json({ user: session.user });
        return;
      } catch (error) {
        if (!isUnauthorized(error)) throw error;
      }
    }

    if (accessToken || refreshToken) clearSessionCookies(res, settings);
    res.json({ user: null });
  });

  router.post('/refresh', sessionLimiter, async (req, res) => {
    const refreshToken: unknown = req.cookies?.snbt_refresh;
    if (typeof refreshToken !== 'string' || !refreshToken) {
      throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi refresh tidak ditemukan.');
    }
    const session = await services.auth.refreshSession(refreshToken);
    setSessionCookies(res, session, settings);
    res.json({ user: session.user });
  });

  router.post('/logout', async (req, res) => {
    const accessToken = typeof req.cookies?.snbt_access === 'string' ? req.cookies.snbt_access : '';
    const refreshToken = typeof req.cookies?.snbt_refresh === 'string' ? req.cookies.snbt_refresh : undefined;
    if (accessToken) await services.auth.signOut(accessToken, refreshToken);
    clearSessionCookies(res, settings);
    res.json({ ok: true });
  });

  router.get('/me', createRequireAuth(services), (req, res) => {
    res.json({ user: getAuth(req).user });
  });

  return router;
}
