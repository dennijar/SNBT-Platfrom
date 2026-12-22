import { describe, expect, it } from 'vitest';
import { MemoryDataDriver } from '../../server/drivers/memory-data';

const USER_A = '10000000-0000-4000-8000-00000000000a';
const USER_B = '10000000-0000-4000-8000-00000000000b';
const TOKEN = 'SNBT-SEED-2026';

function setup() {
  let timestamp = Date.parse('2026-06-01T08:00:00.000Z');
  const driver = new MemoryDataDriver(() => new Date(timestamp));
  return {
    driver,
    advance(milliseconds: number) { timestamp += milliseconds; },
    setNow(value: string) { timestamp = Date.parse(value); },
  };
}

async function startAttempt(driver: MemoryDataDriver, userId = USER_A, subtestIndex = 0) {
  const tryouts = await driver.listTryouts();
  const tryout = tryouts[0];
  const subtest = tryout.subtests[subtestIndex];
  return driver.startAttempt(userId, tryout.id, subtest.id, TOKEN);
}

describe('MemoryDataDriver', () => {
  it('memfilter jalur/tryout/subtes dan memaginasi bank soal tanpa membocorkan kunci atau pembahasan', async () => {
    const { driver } = setup();
    const tryouts = await driver.listTryouts();
    expect(tryouts).toHaveLength(5);
    expect(new Set(tryouts.map((tryout) => tryout.track))).toEqual(new Set(['snbt', 'cpns', 'kedinasan']));
    const all = await driver.listQuestions({ page: 1, pageSize: 50 });
    expect(all.total).toBe(59);

    const firstPage = await driver.listQuestions({ tryoutId: tryouts[0].id, page: 1, pageSize: 5 });
    const secondPage = await driver.listQuestions({ tryoutId: tryouts[0].id, page: 2, pageSize: 5 });
    expect(firstPage.total).toBe(9);
    expect(firstPage.totalPages).toBe(2);
    expect(firstPage.items).toHaveLength(5);
    expect(secondPage.items).toHaveLength(4);
    expect(JSON.stringify(firstPage)).not.toContain('correctOption');
    expect(JSON.stringify(firstPage)).not.toContain('solutionSteps');
    expect(JSON.stringify(firstPage)).not.toContain('optionScores');

    const subtestId = tryouts[0].subtests[0].id;
    const filtered = await driver.listQuestions({ subtestId, page: 1, pageSize: 50 });
    expect(filtered.total).toBe(3);
    expect(filtered.items.every((item) => item.subtestId === subtestId)).toBe(true);
    const trackFiltered = await driver.listQuestions({ track: 'cpns', page: 1, pageSize: 50 });
    expect(trackFiltered.total).toBe(27);
    expect(trackFiltered.items.every((item) => item.track === 'cpns' && item.frameworkYear === 2026)).toBe(true);

    const search = await driver.listQuestions({ q: 'tabung', page: 1, pageSize: 50 });
    expect(search.total).toBe(1);
    expect(search.items[0].prompt).toContain('tabung');
    const combined = await driver.listQuestions({ q: 'tabung', subtestId, page: 1, pageSize: 50 });
    expect(combined.total).toBe(0);
  });

  it('memverifikasi token lagi saat attempt dibuat dan menolak token salah/kedaluwarsa', async () => {
    const { driver, setNow } = setup();
    const tryout = (await driver.listTryouts())[0];
    const subtest = tryout.subtests[0];

    expect(await driver.verifyToken(tryout.id, TOKEN)).toBe(true);
    expect(await driver.verifyToken(tryout.id, 'TOKEN-SALAH-123')).toBe(false);
    await expect(driver.startAttempt(USER_A, tryout.id, subtest.id, 'TOKEN-SALAH-123'))
      .rejects.toMatchObject({ status: 403, code: 'INVALID_TOKEN' });

    setNow('2028-01-01T00:00:00.000Z');
    expect(await driver.verifyToken(tryout.id, TOKEN)).toBe(false);
    await expect(driver.startAttempt(USER_A, tryout.id, subtest.id, TOKEN))
      .rejects.toMatchObject({ status: 403, code: 'INVALID_TOKEN' });
  });

  it('menegakkan kuota token secara server-side', async () => {
    const { driver } = setup();
    for (let index = 0; index < 100; index += 1) await startAttempt(driver);
    const tryout = (await driver.listTryouts())[0];
    expect(await driver.verifyToken(tryout.id, TOKEN)).toBe(false);
    await expect(startAttempt(driver)).rejects.toMatchObject({ status: 403, code: 'INVALID_TOKEN' });
  });

  it('menyimpan jawaban, memulihkannya, dan menghitung skor serta submit idempoten di server', async () => {
    const { driver, advance } = setup();
    const started = await startAttempt(driver);
    const questions = await driver.getAttemptQuestions(USER_A, started.attemptId);
    expect(questions.questions).toHaveLength(3);
    expect(JSON.stringify(questions)).not.toContain('correctOption');
    expect(JSON.stringify(questions)).not.toContain('solutionSteps');

    const [first, second, third] = questions.questions;
    await driver.saveAnswer(USER_A, started.attemptId, first.id, 0); // benar
    await driver.saveAnswer(USER_A, started.attemptId, second.id, 0); // salah
    await driver.saveAnswer(USER_A, started.attemptId, third.id, 2); // benar

    const restored = await driver.getAttemptQuestions(USER_A, started.attemptId);
    expect(restored.answers).toEqual({ [first.id]: 0, [second.id]: 0, [third.id]: 2 });
    await expect(driver.getAttemptResult(USER_A, started.attemptId))
      .rejects.toMatchObject({ status: 409, code: 'ATTEMPT_IN_PROGRESS' });

    const result = await driver.submitAttempt(USER_A, started.attemptId);
    expect(result.score).toBe(67);
    expect(result.rawScore).toBe(2);
    expect(result.maxScore).toBe(3);
    expect(result.track).toBe('snbt');
    expect(result.correctCount).toBe(2);
    expect(result.totalQuestions).toBe(3);
    expect(result.questions[0].correctOption).toBe(0);
    expect(result.questions[0].solutionSteps.length).toBeGreaterThan(0);

    advance(5000);
    const repeated = await driver.submitAttempt(USER_A, started.attemptId);
    expect(repeated).toEqual(result);
    await expect(driver.saveAnswer(USER_A, started.attemptId, first.id, 1))
      .rejects.toMatchObject({ status: 409, code: 'ATTEMPT_ALREADY_SUBMITTED' });
  });

  it('menolak soal lintas subtes dan pilihan di luar rentang', async () => {
    const { driver } = setup();
    const started = await startAttempt(driver);
    const tryouts = await driver.listTryouts();
    const otherSubtestQuestions = await driver.listQuestions({
      subtestId: tryouts[0].subtests[1].id,
      page: 1,
      pageSize: 50,
    });

    await expect(driver.saveAnswer(USER_A, started.attemptId, otherSubtestQuestions.items[0].id, 0))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_ANSWER' });
    const own = await driver.getAttemptQuestions(USER_A, started.attemptId);
    await expect(driver.saveAnswer(USER_A, started.attemptId, own.questions[0].id, 99))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_ANSWER' });
  });

  it('mengisolasi attempt antar pengguna', async () => {
    const { driver } = setup();
    const started = await startAttempt(driver, USER_A);
    const own = await driver.getAttemptQuestions(USER_A, started.attemptId);

    await expect(driver.getAttemptQuestions(USER_B, started.attemptId))
      .rejects.toMatchObject({ status: 404, code: 'ATTEMPT_NOT_FOUND' });
    await expect(driver.saveAnswer(USER_B, started.attemptId, own.questions[0].id, 0))
      .rejects.toMatchObject({ status: 404, code: 'ATTEMPT_NOT_FOUND' });
    await expect(driver.submitAttempt(USER_B, started.attemptId))
      .rejects.toMatchObject({ status: 404, code: 'ATTEMPT_NOT_FOUND' });
    expect((await driver.listAttempts(USER_B, 1, 10)).total).toBe(0);
  });

  it('menolak baca/tulis setelah kedaluwarsa dan menyelesaikan hasil dengan durasi dibatasi', async () => {
    const { driver, advance } = setup();
    const started = await startAttempt(driver);
    const questions = await driver.getAttemptQuestions(USER_A, started.attemptId);
    await driver.saveAnswer(USER_A, started.attemptId, questions.questions[0].id, 0);
    advance(601_000);

    await expect(driver.getAttemptQuestions(USER_A, started.attemptId))
      .rejects.toMatchObject({ status: 409, code: 'ATTEMPT_EXPIRED' });
    await expect(driver.saveAnswer(USER_A, started.attemptId, questions.questions[1].id, 1))
      .rejects.toMatchObject({ status: 409, code: 'ATTEMPT_EXPIRED' });

    const result = await driver.getAttemptResult(USER_A, started.attemptId);
    expect(result.status).toBe('submitted');
    expect(result.durationSeconds).toBe(600);
    expect(result.score).toBe(33);
  });

  it('menghitung TKP weighted dari bobot opsi dan menyimpan raw/max score', async () => {
    const { driver } = setup();
    const tryouts = await driver.listTryouts();
    const cpns = tryouts.find((tryout) => tryout.track === 'cpns')!;
    const subtest = cpns.subtests.find((item) => item.scoringMode === 'weighted')!;
    const started = await driver.startAttempt(USER_A, cpns.id, subtest.id, 'CPNS-SEED-2026');
    const payload = await driver.getAttemptQuestions(USER_A, started.attemptId);
    expect(payload.scoringMode).toBe('weighted');
    expect(payload.pointsPerQuestion).toBe(5);
    expect(JSON.stringify(payload)).not.toContain('optionScores');
    expect(JSON.stringify(payload)).not.toContain('correctOption');
    await driver.saveAnswer(USER_A, started.attemptId, payload.questions[0].id, 2); // 5
    await driver.saveAnswer(USER_A, started.attemptId, payload.questions[1].id, 0); // 1
    await driver.saveAnswer(USER_A, started.attemptId, payload.questions[2].id, 3); // 5
    const result = await driver.submitAttempt(USER_A, started.attemptId);
    expect(result).toMatchObject({ rawScore: 11, maxScore: 15, score: 73, correctCount: 2, totalQuestions: 3 });
    expect(result.questions[0].optionScores).toEqual([1, 1, 5, 1, 2]);
    expect(result.questions[0].solutionSteps.length).toBeGreaterThan(0);
  });

  it('menolak token dan subtes lintas tryout', async () => {
    const { driver } = setup();
    const tryouts = await driver.listTryouts();
    const cpns = tryouts.find((tryout) => tryout.track === 'cpns')!;
    const snbt = tryouts.find((tryout) => tryout.track === 'snbt')!;
    await expect(driver.startAttempt(USER_A, cpns.id, snbt.subtests[0].id, 'CPNS-SEED-2026'))
      .rejects.toMatchObject({ status: 404, code: 'SUBTEST_NOT_FOUND' });
    await expect(driver.startAttempt(USER_A, cpns.id, cpns.subtests[0].id, 'SNBT-SEED-2026'))
      .rejects.toMatchObject({ status: 403, code: 'INVALID_TOKEN' });
  });

  it('menyimpan checklist per pengguna dan memfilter materi berdasarkan jalur', async () => {
    const { driver } = setup();
    const all = await driver.listLearningResources(USER_A);
    expect(all).toHaveLength(18);
    expect(all.every((resource) => resource.completed === false)).toBe(true);
    expect((await driver.listLearningResources(USER_A, 'cpns')).every((resource) => resource.track === 'cpns')).toBe(true);
    await driver.setLearningResourceCompleted(USER_A, 'cpns-kepmen-674-2026', true);
    expect((await driver.listLearningResources(USER_A)).find((resource) => resource.id === 'cpns-kepmen-674-2026')?.completed).toBe(true);
    expect((await driver.listLearningResources(USER_B)).find((resource) => resource.id === 'cpns-kepmen-674-2026')?.completed).toBe(false);
    expect((await driver.getDashboard(USER_A)).learningCompleted).toBe(1);
    expect((await driver.getDashboard(USER_B)).learningCompleted).toBe(0);
    await driver.setLearningResourceCompleted(USER_A, 'cpns-kepmen-674-2026', false);
    expect((await driver.getDashboard(USER_A)).learningCompleted).toBe(0);
    await expect(driver.setLearningResourceCompleted(USER_A, 'not-a-resource', true))
      .rejects.toMatchObject({ status: 404, code: 'RESOURCE_NOT_FOUND' });
  });

  it('memaginasi riwayat dan menghitung dashboard hanya dari attempt milik pengguna', async () => {
    const { driver, advance } = setup();
    for (let index = 0; index < 3; index += 1) {
      const started = await startAttempt(driver);
      const questions = await driver.getAttemptQuestions(USER_A, started.attemptId);
      await driver.saveAnswer(USER_A, started.attemptId, questions.questions[0].id, 0);
      await driver.submitAttempt(USER_A, started.attemptId);
      advance(1000);
    }
    const other = await startAttempt(driver, USER_B);
    await driver.submitAttempt(USER_B, other.attemptId);

    const firstPage = await driver.listAttempts(USER_A, 1, 2);
    const secondPage = await driver.listAttempts(USER_A, 2, 2);
    expect(firstPage.total).toBe(3);
    expect(firstPage.totalPages).toBe(2);
    expect(firstPage.items).toHaveLength(2);
    expect(secondPage.items).toHaveLength(1);

    const dashboard = await driver.getDashboard(USER_A);
    expect(dashboard.totalAttempts).toBe(3);
    expect(dashboard.averageScore).toBe(33);
    expect(dashboard.bestScore).toBe(33);
    expect(dashboard.recent).toHaveLength(3);
  });
});
