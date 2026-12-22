import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type {
  AttemptQuestions,
  AttemptResult,
  AttemptSummary,
  DashboardData,
  LearningResource,
  Paginated,
  QuestionBankItem,
  QuestionQuery,
  StartAttemptResponse,
  TryoutSummary,
} from '../../shared/types';
import type { TrackId } from '../../shared/tracks';
import { HttpError } from '../http';
import { captureException } from '../monitoring';
import type { DataDriver } from './types';

const errorMap: Record<string, { status: number; message: string }> = {
  UNAUTHORIZED: { status: 401, message: 'Sesi tidak valid.' },
  INVALID_TOKEN: { status: 403, message: 'Token tidak valid, kedaluwarsa, atau kuotanya habis.' },
  TRYOUT_NOT_FOUND: { status: 404, message: 'Try out tidak ditemukan.' },
  SUBTEST_NOT_FOUND: { status: 404, message: 'Subtes tidak ditemukan.' },
  ATTEMPT_NOT_FOUND: { status: 404, message: 'Attempt tidak ditemukan.' },
  NO_QUESTIONS: { status: 409, message: 'Subtes belum memiliki soal aktif.' },
  INVALID_ANSWER: { status: 400, message: 'Soal atau pilihan jawaban tidak valid.' },
  INVALID_PAGINATION: { status: 400, message: 'Pagination tidak valid.' },
  ATTEMPT_EXPIRED: { status: 409, message: 'Waktu attempt telah habis.' },
  ATTEMPT_IN_PROGRESS: { status: 409, message: 'Attempt masih berjalan.' },
  ATTEMPT_ALREADY_SUBMITTED: { status: 409, message: 'Attempt sudah dikumpulkan.' },
  RESOURCE_NOT_FOUND: { status: 404, message: 'Materi belajar tidak ditemukan.' },
};

function mapRpcError(error: PostgrestError) {
  const code = Object.keys(errorMap).find((candidate) => error.message.includes(candidate));
  if (code) {
    const mapped = errorMap[code];
    return new HttpError(mapped.status, code, mapped.message);
  }
  captureException(error);
  return new HttpError(500, 'DATABASE_ERROR', 'Operasi database tidak berhasil. Silakan coba lagi.');
}

function hashToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export class SupabaseDataDriver implements DataDriver {
  constructor(private readonly client: SupabaseClient) {}

  private async rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(name, params);
    if (error) throw mapRpcError(error);
    return data as T;
  }

  listTryouts() {
    return this.rpc<TryoutSummary[]>('list_tryouts', {});
  }

  listQuestions(query: QuestionQuery) {
    return this.rpc<Paginated<QuestionBankItem>>('list_questions', {
      p_q: query.q ?? null,
      p_subtest_id: query.subtestId ?? null,
      p_tryout_id: query.tryoutId ?? null,
      p_track: query.track ?? null,
      p_difficulty: query.difficulty ?? null,
      p_page: query.page,
      p_page_size: query.pageSize,
    });
  }

  verifyToken(tryoutId: string, token: string) {
    return this.rpc<boolean>('verify_access_token', { p_tryout_id: tryoutId, p_token_hash: hashToken(token) });
  }

  startAttempt(_userId: string, tryoutId: string, subtestId: string, token: string) {
    return this.rpc<StartAttemptResponse>('start_attempt', {
      p_tryout_id: tryoutId,
      p_subtest_id: subtestId,
      p_token_hash: hashToken(token),
    });
  }

  getAttemptQuestions(_userId: string, attemptId: string) {
    return this.rpc<AttemptQuestions>('get_attempt_questions', { p_attempt_id: attemptId });
  }

  async saveAnswer(_userId: string, attemptId: string, questionId: string, selectedOption: number) {
    await this.rpc<null>('save_answer', {
      p_attempt_id: attemptId,
      p_question_id: questionId,
      p_selected_option: selectedOption,
    });
  }

  submitAttempt(_userId: string, attemptId: string) {
    return this.rpc<AttemptResult>('submit_attempt', { p_attempt_id: attemptId });
  }

  getAttemptResult(_userId: string, attemptId: string) {
    return this.rpc<AttemptResult>('get_attempt_result', { p_attempt_id: attemptId });
  }

  listAttempts(_userId: string, page: number, pageSize: number) {
    return this.rpc<Paginated<AttemptSummary>>('list_attempts', { p_page: page, p_page_size: pageSize });
  }

  getDashboard(_userId: string) {
    return this.rpc<DashboardData>('get_dashboard', {});
  }

  listLearningResources(_userId: string, track?: TrackId) {
    return this.rpc<LearningResource[]>('list_learning_resources', { p_track: track ?? null });
  }

  async setLearningResourceCompleted(_userId: string, resourceId: string, completed: boolean) {
    await this.rpc<null>('set_learning_progress', {
      p_resource_id: resourceId,
      p_completed: completed,
    });
  }
}

export function createSupabaseDataDriver(url: string, anonKey: string, accessToken: string) {
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return new SupabaseDataDriver(client);
}
