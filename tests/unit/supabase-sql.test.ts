import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const migration = (name: string) => readFileSync(new URL(`supabase/migrations/${name}`, root), 'utf8');
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const TRYOUT_ID = '10000000-0000-4000-8000-000000000001';
const SUBTEST_ID = '20000000-0000-4000-8000-000000000001';
const OTHER_SUBTEST_ID = '20000000-0000-4000-8000-000000000002';
const QUESTION_ID = '30000000-0000-4000-8000-000000000001';
const OTHER_QUESTION_ID = '30000000-0000-4000-8000-000000000004';
const RAW_TOKEN = 'SNBT-SEED-2026';
const TOKEN_HASH = createHash('sha256').update(RAW_TOKEN, 'utf8').digest('hex');
const CPNS_TRYOUT_ID = '10000000-0000-4000-8000-000000000002';
const CPNS_TKP_SUBTEST_ID = '20000000-0000-4000-8000-000000000006';
const CPNS_TOKEN_HASH = createHash('sha256').update('CPNS-SEED-2026', 'utf8').digest('hex');
const EXTERNAL_TOKEN_HASH = createHash('sha256').update('CPNS-CCBY-SEED-2026', 'utf8').digest('hex');
const EXTERNAL_TRYOUT_ID = '10000000-0000-4000-8000-000000000005';
const EXTERNAL_TKP_SUBTEST_ID = '20000000-0000-4000-8000-000000000019';

let db: PGlite;

async function asUser<T>(userId: string, operation: () => Promise<T>): Promise<T> {
  await db.exec('reset role;');
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, role: 'authenticated' })]);
  await db.exec('set role authenticated;');
  try {
    return await operation();
  } finally {
    await db.exec('reset role;');
  }
}

async function rpcJson<T>(sql: string, params: unknown[] = []): Promise<T> {
  const result = await db.query<{ result: string }>(sql, params);
  return JSON.parse(result.rows[0].result) as T;
}

beforeAll(async () => {
  db = new PGlite();
  await db.waitReady;
  await db.exec(`
    create schema auth;
    create table auth.users (
      id uuid primary key,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );
    create role anon nologin;
    create role authenticated nologin;
    create function auth.uid() returns uuid
    language sql stable set search_path = '' as $$
      select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  await db.exec(migration('20261218000100_initial_schema.sql'));
  await db.exec(migration('20261218000200_rpc.sql'));
  await db.exec(migration('20261218000300_seed.sql'));
  await db.query(
    'insert into auth.users (id, raw_user_meta_data) values ($1, $2), ($3, $4)',
    [USER_A, JSON.stringify({ full_name: 'Pengguna A' }), USER_B, JSON.stringify({ full_name: 'Pengguna B' })],
  );
}, 30_000);

afterAll(async () => {
  if (db) await db.close();
});

describe('migration PostgreSQL dan RLS pada engine test', () => {
  it('menjalankan migration, seed, RPC, ownership, dan RLS dengan dua pengguna', async () => {
    const rls = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname in ('profiles','tryouts','subtests','questions','access_tokens','attempts','answers','learning_resources','learning_progress') order by relname",
    );
    expect(rls.rows).toHaveLength(9);
    expect(rls.rows.every((row) => row.relrowsecurity)).toBe(true);

    const profiles = await db.query<{ id: string; full_name: string }>('select id, full_name from public.profiles order by full_name');
    expect(profiles.rows).toEqual([
      { id: USER_A, full_name: 'Pengguna A' },
      { id: USER_B, full_name: 'Pengguna B' },
    ]);

    const storedToken = await db.query<{ token_hash: string }>('select token_hash from public.access_tokens');
    expect(storedToken.rows).toHaveLength(5);
    expect(storedToken.rows.some((row) => row.token_hash === TOKEN_HASH)).toBe(true);
    expect(storedToken.rows.every((row) => row.token_hash !== RAW_TOKEN)).toBe(true);

    await expect(asUser(USER_A, () => db.query('select * from public.questions'))).rejects.toThrow(/permission denied/i);
    await expect(asUser(USER_A, () => db.query('select * from public.access_tokens'))).rejects.toThrow(/permission denied/i);

    const valid = await asUser(USER_A, () => db.query<{ verify_access_token: boolean }>(
      'select public.verify_access_token($1, $2) as verify_access_token', [TRYOUT_ID, TOKEN_HASH],
    ));
    expect(valid.rows[0].verify_access_token).toBe(true);

    const startedA = await asUser(USER_A, () => rpcJson<{ attemptId: string }>(
      'select public.start_attempt($1, $2, $3)::text as result', [TRYOUT_ID, SUBTEST_ID, TOKEN_HASH],
    ));
    const attemptA = startedA.attemptId;

    const publicQuestions = await asUser(USER_A, () => rpcJson<{ questions: Array<Record<string, unknown>> }>(
      'select public.get_attempt_questions($1)::text as result', [attemptA],
    ));
    expect(publicQuestions.questions).toHaveLength(3);
    expect(publicQuestions).toMatchObject({ licenseUrl: null, sourceType: 'original' });
    expect(JSON.stringify(publicQuestions)).not.toContain('correctOption');
    expect(JSON.stringify(publicQuestions)).not.toContain('solutionSteps');

    await asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptA, QUESTION_ID, 0]));
    await expect(asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptA, OTHER_QUESTION_ID, 0])))
      .rejects.toThrow(/INVALID_ANSWER/);

    const submittedA = await asUser(USER_A, () => rpcJson<{ score: number; submittedAt: string; correctCount: number }>(
      'select public.submit_attempt($1)::text as result', [attemptA],
    ));
    expect(submittedA.score).toBe(33);
    expect(submittedA.correctCount).toBe(1);
    const submittedARaw = await asUser(USER_A, () => rpcJson<{ rawScore: number; maxScore: number; track: string }>(
      'select public.get_attempt_result($1)::text as result', [attemptA],
    ));
    expect(submittedARaw).toMatchObject({ rawScore: 1, maxScore: 3, track: 'snbt' });
    const repeatedA = await asUser(USER_A, () => rpcJson<{ submittedAt: string }>(
      'select public.submit_attempt($1)::text as result', [attemptA],
    ));
    expect(repeatedA.submittedAt).toBe(submittedA.submittedAt);

    const startedB = await asUser(USER_B, () => rpcJson<{ attemptId: string }>(
      'select public.start_attempt($1, $2, $3)::text as result', [TRYOUT_ID, SUBTEST_ID, TOKEN_HASH],
    ));
    const attemptB = startedB.attemptId;

    await expect(asUser(USER_B, () => db.query('select public.get_attempt_questions($1)', [attemptA])))
      .rejects.toThrow(/ATTEMPT_NOT_FOUND/);
    await expect(asUser(USER_B, () => db.query('select public.save_answer($1, $2, $3)', [attemptA, QUESTION_ID, 0])))
      .rejects.toThrow(/ATTEMPT_NOT_FOUND/);
    await expect(asUser(USER_B, () => db.query('select public.submit_attempt($1)', [attemptA])))
      .rejects.toThrow(/ATTEMPT_NOT_FOUND/);

    const attemptsA = await asUser(USER_A, () => db.query<{ id: string; user_id: string }>('select id, user_id from public.attempts'));
    expect(attemptsA.rows).toHaveLength(1);
    expect(attemptsA.rows[0]).toEqual({ id: attemptA, user_id: USER_A });
    const attemptsB = await asUser(USER_B, () => db.query<{ id: string; user_id: string }>('select id, user_id from public.attempts'));
    expect(attemptsB.rows).toHaveLength(1);
    expect(attemptsB.rows[0]).toEqual({ id: attemptB, user_id: USER_B });

    const answersA = await asUser(USER_A, () => db.query('select * from public.answers'));
    const answersB = await asUser(USER_B, () => db.query('select * from public.answers'));
    expect(answersA.rows).toHaveLength(1);
    expect(answersB.rows).toHaveLength(0);
    await expect(asUser(USER_A, () => db.query(
      'insert into public.attempts (user_id, tryout_id, subtest_id, access_token_id, ends_at, total_questions) values ($1, $2, $3, $4, now() + interval \'1 hour\', 1)',
      [USER_A, TRYOUT_ID, SUBTEST_ID, '40000000-0000-4000-8000-000000000001'],
    ))).rejects.toThrow(/permission denied/i);

    const bank = await asUser(USER_A, () => rpcJson<{ total: number; items: Array<Record<string, unknown>>; totalPages: number }>(
      'select public.list_questions($1, $2, $3, $4, $5, $6, $7)::text as result', [null, null, null, null, null, 1, 5],
    ));
    expect(bank.total).toBe(59);
    expect(bank.totalPages).toBe(12);
    expect(bank.items).toHaveLength(5);
    expect(JSON.stringify(bank)).not.toContain('correctOption');
    expect(JSON.stringify(bank)).not.toContain('solutionSteps');
    expect(JSON.stringify(bank)).not.toContain('optionScores');

    const filtered = await asUser(USER_A, () => rpcJson<{ total: number }>(
      'select public.list_questions($1, $2, $3, $4, $5, $6, $7)::text as result', ['tabung', OTHER_SUBTEST_ID, null, null, 'Sedang', 1, 50],
    ));
    expect(filtered.total).toBe(1);
    const trackFiltered = await asUser(USER_A, () => rpcJson<{ total: number; items: Array<{ track: string }> }>(
      'select public.list_questions($1, $2, $3, $4, $5, $6, $7)::text as result', [null, null, null, 'cpns', null, 1, 50],
    ));
    expect(trackFiltered.total).toBe(27);
    expect(trackFiltered.items.every((item) => item.track === 'cpns')).toBe(true);

    await db.query(
      "update public.attempts set started_at = now() - interval '601 seconds', ends_at = now() - interval '1 second' where id = $1",
      [attemptB],
    );
    await expect(asUser(USER_B, () => db.query('select public.save_answer($1, $2, $3)', [attemptB, QUESTION_ID, 0])))
      .rejects.toThrow(/ATTEMPT_EXPIRED/);
    const expiredResult = await asUser(USER_B, () => rpcJson<{ status: string; durationSeconds: number }>(
      'select public.get_attempt_result($1)::text as result', [attemptB],
    ));
    expect(expiredResult.status).toBe('submitted');
    expect(expiredResult.durationSeconds).toBeLessThanOrEqual(600);
  }, 30_000);

  it('menghitung scoring weighted TKP dan merahasiakan bobot sebelum submit', async () => {
    const started = await asUser(USER_A, () => rpcJson<{ attemptId: string }>(
      'select public.start_attempt($1, $2, $3)::text as result', [CPNS_TRYOUT_ID, CPNS_TKP_SUBTEST_ID, CPNS_TOKEN_HASH],
    ));
    const attemptId = started.attemptId;
    const publicPayload = await asUser(USER_A, () => rpcJson<{ scoringMode: string; questions: Array<{ id: string }> }>(
      'select public.get_attempt_questions($1)::text as result', [attemptId],
    ));
    expect(publicPayload.scoringMode).toBe('weighted');
    expect(publicPayload.questions).toHaveLength(3);
    expect(JSON.stringify(publicPayload)).not.toContain('optionScores');
    expect(JSON.stringify(publicPayload)).not.toContain('correctOption');
    const questionIds = publicPayload.questions.map((question) => question.id);
    await asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptId, questionIds[0], 2]));
    await asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptId, questionIds[1], 0]));
    await asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptId, questionIds[2], 3]));
    const result = await asUser(USER_A, () => rpcJson<{ rawScore: number; maxScore: number; score: number; correctCount: number; questions: Array<{ optionScores: number[] }> }>(
      'select public.submit_attempt($1)::text as result', [attemptId],
    ));
    expect(result).toMatchObject({ rawScore: 11, maxScore: 15, score: 73, correctCount: 2 });
    expect(result.questions[0].optionScores).toEqual([1, 1, 5, 1, 2]);
  }, 30_000);

  it('menjaga atribusi dan sourceCode paket CC BY serta menghitung enam jawaban TKP maksimum', async () => {
    const started = await asUser(USER_A, () => rpcJson<{ attemptId: string }>(
      'select public.start_attempt($1, $2, $3)::text as result', [EXTERNAL_TRYOUT_ID, EXTERNAL_TKP_SUBTEST_ID, EXTERNAL_TOKEN_HASH],
    ));
    const attemptId = started.attemptId;
    const publicPayload = await asUser(USER_A, () => rpcJson<{
      sourceType: string;
      sourceName: string;
      licenseUrl: string;
      questions: Array<{ id: string }>;
    }>(
      'select public.get_attempt_questions($1)::text as result', [attemptId],
    ));
    expect(publicPayload).toMatchObject({
      sourceType: 'external-practice',
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });
    expect(publicPayload.questions.every((question) => !Object.hasOwn(question, 'sourceCode'))).toBe(true);
    expect(JSON.stringify(publicPayload)).not.toContain('sourceCode');
    expect(JSON.stringify(publicPayload)).not.toContain('correctOption');
    expect(JSON.stringify(publicPayload)).not.toContain('optionScores');
    expect(JSON.stringify(publicPayload)).not.toContain('solutionSteps');

    const maximumOptions = [2, 4, 1, 3, 0, 4];
    for (const [index, question] of publicPayload.questions.entries()) {
      await asUser(USER_A, () => db.query('select public.save_answer($1, $2, $3)', [attemptId, question.id, maximumOptions[index]]));
    }
    const result = await asUser(USER_A, () => rpcJson<{
      rawScore: number;
      maxScore: number;
      score: number;
      correctCount: number;
      sourceName: string;
      licenseUrl: string;
      questions: Array<{ sourceCode: string; optionScores: number[] }>;
    }>(
      'select public.submit_attempt($1)::text as result', [attemptId],
    ));
    expect(result).toMatchObject({
      rawScore: 30,
      maxScore: 30,
      score: 100,
      correctCount: 6,
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });
    expect(result.questions.map((question) => question.sourceCode)).toEqual(['tkp-017', 'tkp-024', 'tkp-025', 'tkp-027', 'tkp-036', 'tkp-038']);
    expect(result.questions.every((question) => question.optionScores.filter((score) => score === 5).length === 1)).toBe(true);

    const bank = await asUser(USER_A, () => rpcJson<{ total: number; items: Array<{ sourceCode: string; licenseUrl: string }> }>(
      'select public.list_questions($1, $2, $3, $4, $5, $6, $7)::text as result', [null, null, EXTERNAL_TRYOUT_ID, null, null, 1, 50],
    ));
    expect(bank.total).toBe(18);
    expect(bank.items).toHaveLength(18);
    expect(bank.items.every((item) => item.sourceCode && item.licenseUrl === 'https://creativecommons.org/licenses/by/4.0/')).toBe(true);
    expect(JSON.stringify(bank)).not.toContain('correctOption');
    expect(JSON.stringify(bank)).not.toContain('optionScores');
  }, 30_000);

  it('mengisolasi progres materi dan menegakkan RLS pada learning_progress', async () => {
    const initial = await asUser(USER_A, () => rpcJson<Array<{ id: string; completed: boolean }>>(
      'select public.list_learning_resources($1)::text as result', ['cpns'],
    ));
    expect(initial).toHaveLength(6);
    expect(initial.every((resource) => !resource.completed)).toBe(true);
    expect(initial.find((resource) => resource.id === 'cpns-cc-by-twk')).toMatchObject({
      sourceName: 'GodzillaCupu dan kontributor',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    });
    await asUser(USER_A, () => db.query('select public.set_learning_progress($1, $2)', ['cpns-kepmen-674-2026', true]));
    const own = await asUser(USER_A, () => rpcJson<Array<{ id: string; completed: boolean }>>(
      'select public.list_learning_resources($1)::text as result', ['cpns'],
    ));
    expect(own.find((resource) => resource.id === 'cpns-kepmen-674-2026')?.completed).toBe(true);
    const other = await asUser(USER_B, () => rpcJson<Array<{ id: string; completed: boolean }>>(
      'select public.list_learning_resources($1)::text as result', ['cpns'],
    ));
    expect(other.find((resource) => resource.id === 'cpns-kepmen-674-2026')?.completed).toBe(false);
    await expect(asUser(USER_B, () => db.query(
      'insert into public.learning_progress (user_id, resource_id) values ($1, $2)',
      [USER_B, 'cpns-kepmen-674-2026'],
    ))).rejects.toThrow(/permission denied/i);
    await asUser(USER_A, () => db.query('select public.set_learning_progress($1, $2)', ['cpns-kepmen-674-2026', false]));
  }, 30_000);
});
