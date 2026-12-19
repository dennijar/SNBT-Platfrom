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
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname in ('profiles','tryouts','subtests','questions','access_tokens','attempts','answers') order by relname",
    );
    expect(rls.rows).toHaveLength(7);
    expect(rls.rows.every((row) => row.relrowsecurity)).toBe(true);

    const profiles = await db.query<{ id: string; full_name: string }>('select id, full_name from public.profiles order by full_name');
    expect(profiles.rows).toEqual([
      { id: USER_A, full_name: 'Pengguna A' },
      { id: USER_B, full_name: 'Pengguna B' },
    ]);

    const storedToken = await db.query<{ token_hash: string }>('select token_hash from public.access_tokens');
    expect(storedToken.rows[0].token_hash).toBe(TOKEN_HASH);
    expect(storedToken.rows[0].token_hash).not.toBe(RAW_TOKEN);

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
      'select public.list_questions($1, $2, $3, $4, $5)::text as result', [null, null, null, 1, 5],
    ));
    expect(bank.total).toBe(9);
    expect(bank.totalPages).toBe(2);
    expect(bank.items).toHaveLength(5);
    expect(JSON.stringify(bank)).not.toContain('correctOption');
    expect(JSON.stringify(bank)).not.toContain('solutionSteps');

    const filtered = await asUser(USER_A, () => rpcJson<{ total: number }>(
      'select public.list_questions($1, $2, $3, $4, $5)::text as result', ['tabung', OTHER_SUBTEST_ID, 'Sedang', 1, 50],
    ));
    expect(filtered.total).toBe(1);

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
});
