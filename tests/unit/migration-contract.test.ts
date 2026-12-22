import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../', import.meta.url);
const schema = readFileSync(new URL('supabase/migrations/20261218000100_initial_schema.sql', root), 'utf8');
const rpc = readFileSync(new URL('supabase/migrations/20261218000200_rpc.sql', root), 'utf8');
const seed = readFileSync(new URL('supabase/migrations/20261218000300_seed.sql', root), 'utf8');

describe('kontrak migration Supabase (statik, bukan pengganti integration test RLS)', () => {
  it('mengaktifkan RLS pada seluruh tabel aplikasi', () => {
    for (const table of ['profiles', 'tryouts', 'subtests', 'questions', 'access_tokens', 'attempts', 'answers', 'learning_resources', 'learning_progress']) {
      expect(schema).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it('tidak memberi client grant langsung ke soal dan token', () => {
    const grant = schema.match(/grant select on table ([\s\S]*?) to authenticated;/)?.[1] ?? '';
    expect(grant).not.toContain('public.questions');
    expect(grant).not.toContain('public.access_tokens');
    expect(schema).toContain('revoke all on table public.profiles, public.tryouts, public.subtests,');
  });

  it('menyimpan hanya hash token pada seed', () => {
    expect(seed).not.toContain('SNBT-SEED-2026');
    expect(seed).toMatch(/[0-9a-f]{64}/);
    expect(rpc).toContain('p_token_hash text');
    expect(rpc).not.toContain('p_token text');
  });

  it('memeriksa auth.uid dan ownership pada operasi attempt sensitif', () => {
    for (const functionName of ['start_attempt', 'save_answer', 'submit_attempt', 'get_attempt_questions', 'get_attempt_result']) {
      const start = rpc.indexOf(`create or replace function public.${functionName}`);
      expect(start).toBeGreaterThanOrEqual(0);
      const end = rpc.indexOf('create or replace function public.', start + 10);
      const body = rpc.slice(start, end < 0 ? undefined : end);
      expect(body).toContain('auth.uid()');
      expect(body).toContain('security definer');
      expect(body).toContain("set search_path = ''");
    }
    expect(rpc).toContain('a.user_id = v_user_id');
  });

  it('menyimpan provenance soal dan lisensi materi tanpa memberi akses langsung ke tabel soal', () => {
    expect(schema).toContain('source_code text check');
    expect(schema).toContain('license_url text check');
    expect(seed).toContain('source_code');
    expect(seed).toContain('license_note, license_url');
    expect(rpc).toContain("'sourceCode', q.source_code");
    expect(rpc).toContain("'licenseUrl', r.license_url");
  });

  it('membuat RPC bank soal terfilter/paginasi tanpa field kunci', () => {
    const start = rpc.indexOf('create or replace function public.list_questions');
    const end = rpc.indexOf('revoke all on function', start);
    const body = rpc.slice(start, end);
    expect(body).toContain('p_subtest_id');
    expect(body).toContain('p_tryout_id');
    expect(body).toContain('p_track');
    expect(body).toContain('p_difficulty');
    expect(body).toContain('limit p_page_size offset');
    expect(body).not.toContain('correctOption');
    expect(body).not.toContain('correct_option');
    expect(body).not.toContain('optionScores');
    expect(body).not.toContain('option_scores');
    expect(body).not.toContain('solutionSteps');
    expect(rpc).toContain('grant execute on function public.list_questions(text, uuid, uuid, text, text, integer, integer) to authenticated;');
    expect(rpc).toContain('grant execute on function public.list_learning_resources(text) to authenticated;');
    expect(rpc).toContain('grant execute on function public.set_learning_progress(text, boolean) to authenticated;');
  });
});
