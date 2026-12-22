import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createRequireAuth, getAuth } from '../auth';
import type { Services } from '../drivers/types';
import type { AppConfig } from '../config';
import { HttpError, sendError } from '../http';
import {
  answerSchema,
  learningProgressSchema,
  learningQuerySchema,
  learningResourceIdSchema,
  paginationSchema,
  questionQuerySchema,
  startAttemptSchema,
  uuidSchema,
  verifyTokenSchema,
} from '../../shared/validation';
import { RATE_LIMIT_WINDOW_MS, resolveRateLimits } from '../rate-limit';

export function createApiRouter(services: Services, settings: AppConfig) {
  const router = Router();
  const attemptLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit: resolveRateLimits(settings).attempt,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new HttpError(429, 'RATE_LIMITED', 'Terlalu banyak percobaan attempt. Coba lagi nanti.')),
  });
  router.use(createRequireAuth(services));

  router.get('/tryouts', async (req, res) => {
    const data = services.createDataDriver(getAuth(req).accessToken);
    res.json(await data.listTryouts());
  });

  router.get('/questions', async (req, res) => {
    const query = questionQuerySchema.parse(req.query);
    const data = services.createDataDriver(getAuth(req).accessToken);
    res.json(await data.listQuestions(query));
  });

  router.get('/learning-resources', async (req, res) => {
    const query = learningQuerySchema.parse(req.query);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.listLearningResources(user.id, query.track));
  });

  router.put('/learning-resources/:resourceId/progress', async (req, res) => {
    const resourceId = learningResourceIdSchema.parse(req.params.resourceId);
    const { completed } = learningProgressSchema.parse(req.body);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    await data.setLearningResourceCompleted(user.id, resourceId, completed);
    res.json({ ok: true });
  });

  router.post('/tokens/verify', attemptLimiter, async (req, res) => {
    const input = verifyTokenSchema.parse(req.body);
    const data = services.createDataDriver(getAuth(req).accessToken);
    if (!await data.verifyToken(input.tryoutId, input.token)) {
      throw new HttpError(403, 'INVALID_TOKEN', 'Token tidak valid, kedaluwarsa, atau kuotanya habis.');
    }
    res.json({ valid: true });
  });

  router.post('/attempts', attemptLimiter, async (req, res) => {
    const input = startAttemptSchema.parse(req.body);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    const result = await data.startAttempt(user.id, input.tryoutId, input.subtestId, input.token);
    res.status(201).json(result);
  });

  router.get('/attempts', async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.listAttempts(user.id, page, pageSize));
  });

  router.get('/attempts/:attemptId/questions', async (req, res) => {
    const attemptId = uuidSchema.parse(req.params.attemptId);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.getAttemptQuestions(user.id, attemptId));
  });

  router.put('/attempts/:attemptId/answers/:questionId', async (req, res) => {
    const attemptId = uuidSchema.parse(req.params.attemptId);
    const questionId = uuidSchema.parse(req.params.questionId);
    const { selectedOption } = answerSchema.parse(req.body);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    await data.saveAnswer(user.id, attemptId, questionId, selectedOption);
    res.json({ ok: true });
  });

  router.post('/attempts/:attemptId/submit', async (req, res) => {
    const attemptId = uuidSchema.parse(req.params.attemptId);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.submitAttempt(user.id, attemptId));
  });

  router.get('/attempts/:attemptId/result', async (req, res) => {
    const attemptId = uuidSchema.parse(req.params.attemptId);
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.getAttemptResult(user.id, attemptId));
  });

  router.get('/dashboard', async (req, res) => {
    const { user, accessToken } = getAuth(req);
    const data = services.createDataDriver(accessToken);
    res.json(await data.getDashboard(user.id));
  });

  return router;
}
