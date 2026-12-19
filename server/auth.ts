import type { Request, RequestHandler, Response } from 'express';
import type { AuthSession, User } from '../shared/types';
import type { AppConfig } from './config';
import { HttpError } from './http';
import type { Services } from './drivers/types';

export const ACCESS_COOKIE = 'snbt_access';
export const REFRESH_COOKIE = 'snbt_refresh';
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

type CookieSettings = Pick<AppConfig, 'COOKIE_SECURE' | 'COOKIE_SAME_SITE'>;

function cookieOptions(settings: CookieSettings) {
  return {
    httpOnly: true,
    sameSite: settings.COOKIE_SAME_SITE,
    secure: settings.COOKIE_SECURE,
    path: '/',
  };
}

export function setSessionCookies(res: Response, session: AuthSession, settings: CookieSettings) {
  res.cookie(ACCESS_COOKIE, session.accessToken, {
    ...cookieOptions(settings),
    maxAge: Math.max(60, session.expiresIn) * 1000,
  });
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...cookieOptions(settings),
    maxAge: REFRESH_MAX_AGE,
  });
}

export function clearSessionCookies(res: Response, settings: CookieSettings) {
  res.clearCookie(ACCESS_COOKIE, cookieOptions(settings));
  res.clearCookie(REFRESH_COOKIE, cookieOptions(settings));
}

export function createRequireAuth(services: Services): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token: unknown = req.cookies?.[ACCESS_COOKIE];
      if (typeof token !== 'string' || !token) {
        throw new HttpError(401, 'UNAUTHENTICATED', 'Silakan masuk untuk melanjutkan.');
      }
      const user = await services.auth.getUser(token);
      req.auth = { user, accessToken: token };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getAuth(req: Request): { user: User; accessToken: string } {
  if (!req.auth) throw new HttpError(401, 'UNAUTHENTICATED', 'Silakan masuk untuk melanjutkan.');
  return req.auth;
}
