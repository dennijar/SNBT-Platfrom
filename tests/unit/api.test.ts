import request from 'supertest';
import type { Express } from 'express';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { loadConfig } from '../../server/config';
import { MemoryAuthDriver } from '../../server/drivers/memory-auth';
import { MemoryDataDriver } from '../../server/drivers/memory-data';
import type { Services } from '../../server/drivers/types';

const TRYOUT_ID = '10000000-0000-4000-8000-000000000001';
const SUBTEST_ID = '20000000-0000-4000-8000-000000000001';
const TOKEN = 'SNBT-SEED-2026';
const LOGIN = { email: 'siswa@example.test', password: 'Belajar123!' };

function makeApp(allowDevAuth = true) {
  const auth = new MemoryAuthDriver();
  const data = new MemoryDataDriver();
  const services: Services = { driverName: 'memory', auth, createDataDriver: () => data };
  const settings = loadConfig({
    NODE_ENV: 'test',
    DATA_DRIVER: 'memory',
    ALLOW_DEMO_MODE: 'false',
    ALLOW_DEV_AUTH: String(allowDevAuth),
  });
  return { app: createApp(services, settings), data };
}

async function login(agent: ReturnType<typeof request.agent>) {
  return agent.post('/api/auth/login').send(LOGIN);
}

async function startAttempt(agent: ReturnType<typeof request.agent>) {
  const response = await agent.post('/api/attempts').send({ tryoutId: TRYOUT_ID, subtestId: SUBTEST_ID, token: TOKEN });
  expect(response.status).toBe(201);
  return response.body.attemptId as string;
}

describe('API integration dengan adapter memory', () => {
  let app: Express;
  beforeEach(() => { app = makeApp().app; });

  it('menjalankan login–token–attempt–save–submit–result–riwayat–dashboard tanpa demo bypass', async () => {
    const agent = request.agent(app);
    expect((await agent.get('/api/tryouts')).status).toBe(401);
    expect((await agent.post('/api/auth/login').send({ ...LOGIN, password: 'salah' })).status).toBe(401);

    const loginResponse = await login(agent);
    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.user.email).toBe(LOGIN.email);
    expect(loginResponse.body).not.toHaveProperty('accessToken');
    const cookies = (loginResponse.headers['set-cookie'] as string[]).join(';');
    expect(cookies).toContain('HttpOnly');
    expect(cookies).toContain('SameSite=Lax');

    const tryouts = await agent.get('/api/tryouts');
    expect(tryouts.status).toBe(200);
    expect(tryouts.body).toHaveLength(5);
    expect(tryouts.body[0].subtests).toHaveLength(3);
    expect(tryouts.body.find((item: { id: string }) => item.id === '10000000-0000-4000-8000-000000000005')).toMatchObject({
      sourceType: 'external-practice',
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });

    const invalidToken = { tryoutId: TRYOUT_ID, subtestId: SUBTEST_ID, token: 'TOKEN-SALAH-123' };
    expect((await agent.post('/api/tokens/verify').send(invalidToken)).status).toBe(403);
    expect((await agent.post('/api/attempts').send(invalidToken)).status).toBe(403);
    expect((await agent.post('/api/attempts').send({ tryoutId: TRYOUT_ID, subtestId: SUBTEST_ID })).status).toBe(400);
    expect((await agent.post('/api/tokens/verify').send({ tryoutId: TRYOUT_ID, token: TOKEN })).status).toBe(200);

    const attemptId = await startAttempt(agent);
    const questions = await agent.get(`/api/attempts/${attemptId}/questions`);
    expect(questions.status).toBe(200);
    expect(questions.body.questions).toHaveLength(3);
    expect(JSON.stringify(questions.body)).not.toContain('correctOption');
    expect(JSON.stringify(questions.body)).not.toContain('solutionSteps');
    expect(questions.body.licenseNote).toContain('Soal latihan original IdeaLearn');
    const questionId = questions.body.questions[0].id as string;

    expect((await agent.put(`/api/attempts/${attemptId}/answers/${questionId}`).send({ selectedOption: 0 })).status).toBe(200);
    const restored = await agent.get(`/api/attempts/${attemptId}/questions`);
    expect(restored.body.answers[questionId]).toBe(0);

    const submitted = await agent.post(`/api/attempts/${attemptId}/submit`).send({});
    expect(submitted.status).toBe(200);
    expect(submitted.body.score).toBe(33);
    expect(submitted.body.rawScore).toBe(1);
    expect(submitted.body.maxScore).toBe(3);
    expect(submitted.body.track).toBe('snbt');
    expect(submitted.body.questions[0]).toHaveProperty('correctOption');
    expect(submitted.body.questions[0]).toHaveProperty('solutionSteps');
    const repeated = await agent.post(`/api/attempts/${attemptId}/submit`).send({});
    expect(repeated.body).toEqual(submitted.body);

    const result = await agent.get(`/api/attempts/${attemptId}/result`);
    expect(result.status).toBe(200);
    expect(result.body.attemptId).toBe(attemptId);
    const history = await agent.get('/api/attempts?page=1&pageSize=1');
    expect(history.body.total).toBe(1);
    expect(history.body.items[0].attemptId).toBe(attemptId);
    const dashboard = await agent.get('/api/dashboard');
    expect(dashboard.body.totalAttempts).toBe(1);
    expect(dashboard.body.bestScore).toBe(33);

    expect((await agent.post('/api/auth/logout').send({})).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('menjalankan paket CC BY dengan atribusi, sourceCode, dan scoring weighted tanpa membocorkan kunci', async () => {
    const agent = request.agent(app);
    await login(agent);
    const started = await agent.post('/api/attempts').send({
      tryoutId: '10000000-0000-4000-8000-000000000005',
      subtestId: '20000000-0000-4000-8000-000000000019',
      token: 'CPNS-CCBY-SEED-2026',
    });
    expect(started.status).toBe(201);
    const attemptId = started.body.attemptId as string;
    const payload = await agent.get(`/api/attempts/${attemptId}/questions`);
    expect(payload.status).toBe(200);
    expect(payload.body).toMatchObject({
      sourceType: 'external-practice',
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      scoringMode: 'weighted',
    });
    expect(payload.body.questions.every((question: object) => !Object.hasOwn(question, 'sourceCode'))).toBe(true);
    expect(JSON.stringify(payload.body)).not.toContain('sourceCode');
    expect(JSON.stringify(payload.body)).not.toContain('correctOption');
    expect(JSON.stringify(payload.body)).not.toContain('optionScores');
    expect(JSON.stringify(payload.body)).not.toContain('solutionSteps');

    const maximumOptions = [2, 4, 1, 3, 0, 4];
    for (const [index, question] of payload.body.questions.entries()) {
      const saved = await agent.put(`/api/attempts/${attemptId}/answers/${(question as { id: string }).id}`).send({ selectedOption: maximumOptions[index] });
      expect(saved.status).toBe(200);
    }
    const submitted = await agent.post(`/api/attempts/${attemptId}/submit`).send({});
    expect(submitted.status).toBe(200);
    expect(submitted.body).toMatchObject({
      rawScore: 30,
      maxScore: 30,
      score: 100,
      correctCount: 6,
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });
    expect(submitted.body.questions.map((question: { sourceCode: string }) => question.sourceCode)).toEqual(['tkp-017', 'tkp-024', 'tkp-025', 'tkp-027', 'tkp-036', 'tkp-038']);
    expect(submitted.body.questions.every((question: { optionScores: number[] }) => question.optionScores.filter((score) => score === 5).length === 1)).toBe(true);
  });

  it('Tidak mengizinkan pengguna lain membaca, mengubah, atau submit attempt', async () => {
    const owner = request.agent(app);
    await login(owner);
    const attemptId = await startAttempt(owner);
    const questions = await owner.get(`/api/attempts/${attemptId}/questions`);
    const questionId = questions.body.questions[0].id as string;

    const other = request.agent(app);
    const registration = await other.post('/api/auth/register').send({
      fullName: 'Pengguna Lain',
      email: 'lain@example.test',
      password: 'Belajar123!',
    });
    expect(registration.status).toBe(201);

    expect((await other.get(`/api/attempts/${attemptId}/questions`)).status).toBe(404);
    expect((await other.put(`/api/attempts/${attemptId}/answers/${questionId}`).send({ selectedOption: 0 })).status).toBe(404);
    expect((await other.post(`/api/attempts/${attemptId}/submit`).send({})).status).toBe(404);
    expect((await other.get(`/api/attempts/${attemptId}/result`)).status).toBe(404);
    expect((await other.get('/api/attempts')).body.total).toBe(0);
  });

  it('menyediakan filter jalur/tryout/subtes, pagination soal yang aman, dan validasi query', async () => {
    const agent = request.agent(app);
    await login(agent);
    const all = await agent.get('/api/questions?page=1&pageSize=50');
    expect(all.body.total).toBe(59);
    const page = await agent.get(`/api/questions?tryoutId=${TRYOUT_ID}&page=2&pageSize=5`);
    expect(page.status).toBe(200);
    expect(page.body).toMatchObject({ total: 9, page: 2, pageSize: 5, totalPages: 2 });
    expect(page.body.items).toHaveLength(4);
    expect(JSON.stringify(page.body)).not.toContain('correctOption');
    expect(JSON.stringify(page.body)).not.toContain('optionScores');

    const filtered = await agent.get(`/api/questions?subtestId=${SUBTEST_ID}&difficulty=Mudah&page=1&pageSize=50`);
    expect(filtered.body.total).toBe(2);
    expect(filtered.body.items.every((item: { subtestId: string; difficulty: string }) => item.subtestId === SUBTEST_ID && item.difficulty === 'Mudah')).toBe(true);
    const track = await agent.get('/api/questions?track=cpns&page=1&pageSize=50');
    expect(track.body.total).toBe(27);
    expect(track.body.items.every((item: { track: string; frameworkYear: number }) => item.track === 'cpns' && item.frameworkYear === 2026)).toBe(true);
    expect((await agent.get('/api/questions?track=unknown')).status).toBe(400);
    expect((await agent.get('/api/questions?page=0')).status).toBe(400);
    expect((await agent.get('/api/questions?pageSize=51')).status).toBe(400);
    expect((await agent.get('/api/questions?difficulty=Ahli')).status).toBe(400);
  });

  it('menyajikan kurasi materi dan menyimpan checklist hanya untuk pengguna yang login', async () => {
    const agent = request.agent(app);
    expect((await agent.get('/api/learning-resources')).status).toBe(401);
    await login(agent);
    const all = await agent.get('/api/learning-resources');
    expect(all.status).toBe(200);
    expect(all.body).toHaveLength(18);
    expect(all.body.every((item: { completed: boolean }) => item.completed === false)).toBe(true);
    const cpns = await agent.get('/api/learning-resources?track=cpns');
    expect(cpns.body).toHaveLength(6);
    expect(cpns.body.every((item: { track: string }) => item.track === 'cpns')).toBe(true);
    expect(cpns.body.find((item: { id: string }) => item.id === 'cpns-cc-by-twk')).toMatchObject({
      sourceName: 'GodzillaCupu dan kontributor',
      resourceType: 'external-practice',
    });
    expect((await agent.put('/api/learning-resources/cpns-kepmen-674-2026/progress').send({ completed: true })).status).toBe(200);
    const updated = await agent.get('/api/learning-resources?track=cpns');
    expect(updated.body.find((item: { id: string }) => item.id === 'cpns-kepmen-674-2026').completed).toBe(true);
    expect((await agent.get('/api/dashboard')).body.learningCompleted).toBe(1);
    expect((await agent.put('/api/learning-resources/not-a-resource/progress').send({ completed: true })).status).toBe(404);
    expect((await agent.put('/api/learning-resources/cpns-kepmen-674-2026/progress').send({ completed: 'yes' })).status).toBe(400);
    expect((await agent.get('/api/learning-resources?track=unknown')).status).toBe(400);
  });

  it('menyajikan data jurusan resmi dengan filter dan metadata sumber', async () => {
    const response = await request(app).get('/api/majors?level=D4&q=Informatika');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(2);
    expect(response.body.every((item: { level: string; sourceUpdatedAt: string; sourceUrl: string }) => (
      item.level === 'D4' && item.sourceUpdatedAt === '2026-05-25' && item.sourceUrl.startsWith('https://files.snpmb.id/')
    ))).toBe(true);
    expect((await request(app).get('/api/majors')).body).toHaveLength(20);
  });

  it('inisialisasi session tanpa cookie mengembalikan null, bukan 401', async () => {
    const anonymous = await request(app).post('/api/auth/session').send({});
    expect(anonymous.status).toBe(200);
    expect(anonymous.body).toEqual({ user: null });

    const agent = request.agent(app);
    await login(agent);
    const authenticated = await agent.post('/api/auth/session').send({});
    expect(authenticated.status).toBe(200);
    expect(authenticated.body.user.email).toBe(LOGIN.email);
  });

  it('session memutar refresh token dan menolak replay token lama', async () => {
    const loginResponse = await request(app).post('/api/auth/login').send(LOGIN);
    const cookies = loginResponse.headers['set-cookie'] as string[];
    const refreshCookie = cookies.find((cookie) => cookie.startsWith('snbt_refresh='))?.split(';')[0];
    expect(refreshCookie).toBeTruthy();

    const refreshed = await request(app).post('/api/auth/session').set('Cookie', refreshCookie!).send({});
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.user.email).toBe(LOGIN.email);
    const rotatedCookies = refreshed.headers['set-cookie'] as string[];
    const rotatedRefresh = rotatedCookies.find((cookie) => cookie.startsWith('snbt_refresh='))?.split(';')[0];
    expect(rotatedRefresh).toBeTruthy();
    expect(rotatedRefresh).not.toBe(refreshCookie);

    const replay = await request(app).post('/api/auth/session').set('Cookie', refreshCookie!).send({});
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ user: null });
  });

  it('menolak origin tidak dipercaya, non-JSON, dan payload tidak valid', async () => {
    const origin = await request(app).post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send(LOGIN);
    expect(origin.status).toBe(403);
    expect(origin.body.error.code).toBe('ORIGIN_DENIED');

    const nonJson = await request(app).post('/api/auth/login')
      .set('Content-Type', 'text/plain')
      .send('{}');
    expect(nonJson.status).toBe(415);

    const invalid = await request(app).post('/api/auth/login').send({ email: 'bukan-email', password: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('menonaktifkan login adapter development ketika ALLOW_DEV_AUTH=false', async () => {
    const disabled = makeApp(false).app;
    const response = await request(disabled).post('/api/auth/login').send(LOGIN);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('DEV_AUTH_DISABLED');
  });
});
