import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseDataDriver } from '../../server/drivers/supabase-data';

const TRYOUT_ID = '10000000-0000-4000-8000-000000000001';
const SUBTEST_ID = '20000000-0000-4000-8000-000000000001';
const ATTEMPT_ID = '50000000-0000-4000-8000-000000000001';
const QUESTION_ID = '30000000-0000-4000-8000-000000000001';
const RAW_TOKEN = 'SNBT-SEED-2026';

function mockClient(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  const client = { rpc } as unknown as SupabaseClient;
  return { client, rpc };
}

describe('SupabaseDataDriver contract', () => {
  it('mengirim hanya SHA-256 token ke RPC verifikasi', async () => {
    const { client, rpc } = mockClient(true);
    const driver = new SupabaseDataDriver(client);
    await expect(driver.verifyToken(TRYOUT_ID, RAW_TOKEN)).resolves.toBe(true);

    const expectedHash = createHash('sha256').update(RAW_TOKEN, 'utf8').digest('hex');
    expect(rpc).toHaveBeenCalledWith('verify_access_token', {
      p_tryout_id: TRYOUT_ID,
      p_token_hash: expectedHash,
    });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain(RAW_TOKEN);
  });

  it('tidak mempercayai userId dari route saat membuat attempt; auth.uid menjadi otoritas RPC', async () => {
    const response = { attemptId: ATTEMPT_ID, endsAt: '2026-06-01T08:10:00Z', serverTime: '2026-06-01T08:00:00Z' };
    const { client, rpc } = mockClient(response);
    const driver = new SupabaseDataDriver(client);
    await expect(driver.startAttempt('user-yang-tidak-dipercaya', TRYOUT_ID, SUBTEST_ID, RAW_TOKEN)).resolves.toEqual(response);

    const [name, params] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(name).toBe('start_attempt');
    expect(params).not.toHaveProperty('p_user_id');
    expect(params).not.toHaveProperty('user_id');
    expect(params.p_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(params)).not.toContain(RAW_TOKEN);
  });

  it('meneruskan filter dan pagination bank soal tanpa parameter kunci', async () => {
    const { client, rpc } = mockClient({ items: [], total: 0, page: 2, pageSize: 5, totalPages: 0 });
    const driver = new SupabaseDataDriver(client);
    await driver.listQuestions({ q: 'tabung', subtestId: SUBTEST_ID, tryoutId: TRYOUT_ID, track: 'snbt', difficulty: 'Sedang', page: 2, pageSize: 5 });
    expect(rpc).toHaveBeenCalledWith('list_questions', {
      p_q: 'tabung',
      p_subtest_id: SUBTEST_ID,
      p_tryout_id: TRYOUT_ID,
      p_track: 'snbt',
      p_difficulty: 'Sedang',
      p_page: 2,
      p_page_size: 5,
    });
  });

  it('meneruskan filter materi dan progres tanpa mempercayai userId dari route', async () => {
    const { client, rpc } = mockClient([]);
    const driver = new SupabaseDataDriver(client);
    await driver.listLearningResources('user-yang-tidak-dipercaya', 'cpns');
    expect(rpc).toHaveBeenCalledWith('list_learning_resources', { p_track: 'cpns' });
    await driver.setLearningResourceCompleted('user-yang-tidak-dipercaya', 'cpns-kepmen-674-2026', true);
    expect(rpc).toHaveBeenCalledWith('set_learning_progress', {
      p_resource_id: 'cpns-kepmen-674-2026',
      p_completed: true,
    });
    expect(JSON.stringify(rpc.mock.calls)).not.toContain('user-yang-tidak-dipercaya');
  });

  it('memetakan error kedaluwarsa RPC menjadi HTTP 409', async () => {
    const { client } = mockClient(null, { message: 'ATTEMPT_EXPIRED' });
    const driver = new SupabaseDataDriver(client);
    await expect(driver.getAttemptQuestions('user', ATTEMPT_ID))
      .rejects.toMatchObject({ status: 409, code: 'ATTEMPT_EXPIRED' });
  });

  it('memakai attempt dan question ID pada RPC simpan jawaban', async () => {
    const { client, rpc } = mockClient(null);
    const driver = new SupabaseDataDriver(client);
    await driver.saveAnswer('user', ATTEMPT_ID, QUESTION_ID, 2);
    expect(rpc).toHaveBeenCalledWith('save_answer', {
      p_attempt_id: ATTEMPT_ID,
      p_question_id: QUESTION_ID,
      p_selected_option: 2,
    });
  });
});
