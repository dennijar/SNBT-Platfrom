import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { z } from 'zod';
import type { AppConfig } from './config';
import { config } from './config';
import { createServices } from './services';
import type { Services } from './drivers/types';
import { createAuthRouter } from './routes/auth';
import { createApiRouter } from './routes/api';
import { errorHandler, HttpError } from './http';
import majorsJson from './data/majors.json';
import type { MajorProgram } from '../shared/types';

const majors = majorsJson as MajorProgram[];
const majorQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  university: z.string().trim().max(150).optional(),
  level: z.enum(['S1', 'D3', 'D4']).optional(),
});

function originAndJsonGuard(req: express.Request, _res: express.Response, next: express.NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const origin = req.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== req.get('host') && origin !== config.CLIENT_URL) {
        throw new HttpError(403, 'ORIGIN_DENIED', 'Origin request tidak diizinkan.');
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(403, 'ORIGIN_DENIED', 'Origin request tidak valid.');
    }
  }
  if (!req.is('application/json')) {
    throw new HttpError(415, 'JSON_REQUIRED', 'Content-Type application/json diperlukan.');
  }
  next();
}

export function createApp(services: Services = createServices(), settings: AppConfig = config) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://*.sentry.io'],
      },
    },
  }));
  app.use('/api', originAndJsonGuard);
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, driver: services.driverName, serverTime: new Date().toISOString() });
  });

  app.get('/api/majors', (req, res) => {
    const query = majorQuerySchema.parse(req.query);
    const needle = query.q?.toLowerCase();
    const items = majors.filter((major) => (
      (!needle || `${major.university} ${major.program}`.toLowerCase().includes(needle))
      && (!query.university || major.university === query.university)
      && (!query.level || major.level === query.level)
    ));
    res.json(items);
  });

  app.use('/api/auth', createAuthRouter(services, settings));
  app.use('/api', createApiRouter(services, settings));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint API tidak ditemukan.' } });
  });

  if (settings.NODE_ENV === 'production') {
    const distPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    app.use(express.static(distPath, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
      if (req.method === 'GET' && req.accepts('html')) {
        res.sendFile(path.join(distPath, 'index.html'));
        return;
      }
      next();
    });
  } else {
    app.get('/', (_req, res) => res.json({ name: 'IdeaLearn API', driver: services.driverName }));
  }

  app.use(errorHandler);
  return app;
}
