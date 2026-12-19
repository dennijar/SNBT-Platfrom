import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import seedJson from '../../supabase/seed/seed-data.json';
import type {
  AttemptQuestions,
  AttemptResult,
  AttemptSummary,
  DashboardData,
  Paginated,
  PublicQuestion,
  QuestionBankItem,
  QuestionQuery,
  StartAttemptResponse,
  TryoutSummary,
} from '../../shared/types';
import { HttpError } from '../http';
import type { DataDriver } from './types';

interface SeedQuestion {
  id: string;
  subtestId: string;
  prompt: string;
  options: string[];
  correctOption: number;
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  solutionSteps: string[];
  tip: string;
  position: number;
  isActive: boolean;
}

interface SeedData {
  tryout: { id: string; title: string; description: string; isPublished: boolean };
  accessToken: { id: string; token: string; expiresAt: string; maxUses: number };
  subtests: Array<{ id: string; name: string; durationSeconds: number; position: number }>;
  questions: SeedQuestion[];
}

interface TokenRecord {
  id: string;
  tryoutId: string;
  hash: string;
  expiresAt: Date;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

interface AttemptRecord {
  id: string;
  userId: string;
  tryoutId: string;
  subtestId: string;
  tokenId: string;
  status: 'in_progress' | 'submitted';
  startedAt: Date;
  endsAt: Date;
  submittedAt: Date | null;
  score: number | null;
  correctCount: number | null;
  totalQuestions: number;
  answers: Map<string, number>;
}

const seed = seedJson as unknown as SeedData;

function hashToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function hashesEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export class MemoryDataDriver implements DataDriver {
  private readonly attempts = new Map<string, AttemptRecord>();
  private readonly tokens: TokenRecord[];

  constructor(private readonly clock: () => Date = () => new Date()) {
    this.tokens = [{
      id: seed.accessToken.id,
      tryoutId: seed.tryout.id,
      hash: hashToken(seed.accessToken.token),
      expiresAt: new Date(seed.accessToken.expiresAt),
      maxUses: seed.accessToken.maxUses,
      usedCount: 0,
      active: true,
    }];
  }

  private now() {
    return this.clock();
  }

  private findValidToken(tryoutId: string, token: string) {
    const candidateHash = hashToken(token);
    return this.tokens.find((record) => (
      record.tryoutId === tryoutId
      && record.active
      && record.expiresAt.getTime() > this.now().getTime()
      && record.usedCount < record.maxUses
      && hashesEqual(record.hash, candidateHash)
    ));
  }

  private getOwnedAttempt(userId: string, attemptId: string) {
    const attempt = this.attempts.get(attemptId);
    if (!attempt || attempt.userId !== userId) {
      throw new HttpError(404, 'ATTEMPT_NOT_FOUND', 'Attempt tidak ditemukan.');
    }
    return attempt;
  }

  private getSubtest(subtestId: string) {
    const subtest = seed.subtests.find((item) => item.id === subtestId);
    if (!subtest) throw new HttpError(404, 'SUBTEST_NOT_FOUND', 'Subtes tidak ditemukan.');
    return subtest;
  }

  private activeQuestions(subtestId: string) {
    return seed.questions
      .filter((question) => question.subtestId === subtestId && question.isActive)
      .sort((left, right) => left.position - right.position);
  }

  private toPublicQuestion(question: SeedQuestion): PublicQuestion {
    return {
      id: question.id,
      prompt: question.prompt,
      options: [...question.options],
      difficulty: question.difficulty,
      position: question.position,
    };
  }

  private toSummary(attempt: AttemptRecord): AttemptSummary {
    if (attempt.status !== 'submitted' || !attempt.submittedAt || attempt.score === null || attempt.correctCount === null) {
      throw new HttpError(409, 'ATTEMPT_IN_PROGRESS', 'Attempt belum dikumpulkan.');
    }
    return {
      attemptId: attempt.id,
      tryoutTitle: seed.tryout.title,
      subtestName: this.getSubtest(attempt.subtestId).name,
      submittedAt: attempt.submittedAt.toISOString(),
      score: attempt.score,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
    };
  }

  private buildResult(attempt: AttemptRecord): AttemptResult {
    if (attempt.status !== 'submitted' || !attempt.submittedAt || attempt.score === null || attempt.correctCount === null) {
      throw new HttpError(409, 'ATTEMPT_IN_PROGRESS', 'Attempt belum dikumpulkan.');
    }
    const subtest = this.getSubtest(attempt.subtestId);
    const questions = this.activeQuestions(attempt.subtestId).map((question) => ({
      ...this.toPublicQuestion(question),
      correctOption: question.correctOption,
      solutionSteps: [...question.solutionSteps],
      tip: question.tip,
    }));
    const effectiveEnd = Math.min(attempt.submittedAt.getTime(), attempt.endsAt.getTime());
    return {
      attemptId: attempt.id,
      tryoutId: attempt.tryoutId,
      tryoutTitle: seed.tryout.title,
      subtestId: attempt.subtestId,
      subtestName: subtest.name,
      status: 'submitted',
      startedAt: attempt.startedAt.toISOString(),
      endsAt: attempt.endsAt.toISOString(),
      submittedAt: attempt.submittedAt.toISOString(),
      score: attempt.score,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
      durationSeconds: Math.max(0, Math.round((effectiveEnd - attempt.startedAt.getTime()) / 1000)),
      answers: Object.fromEntries(attempt.answers),
      questions,
    };
  }

  async listTryouts(): Promise<TryoutSummary[]> {
    if (!seed.tryout.isPublished) return [];
    return [{
      id: seed.tryout.id,
      title: seed.tryout.title,
      description: seed.tryout.description,
      subtests: seed.subtests
        .slice()
        .sort((left, right) => left.position - right.position)
        .map((subtest) => ({
          ...subtest,
          questionCount: this.activeQuestions(subtest.id).length,
        })),
    }];
  }

  async listQuestions(query: QuestionQuery): Promise<Paginated<QuestionBankItem>> {
    if (!seed.tryout.isPublished) {
      return { items: [], total: 0, page: query.page, pageSize: query.pageSize, totalPages: 0 };
    }
    const needle = query.q?.trim().toLowerCase();
    const filtered = seed.questions
      .filter((question) => question.isActive)
      .filter((question) => !query.subtestId || question.subtestId === query.subtestId)
      .filter((question) => !query.difficulty || question.difficulty === query.difficulty)
      .filter((question) => {
        if (!needle) return true;
        const subtest = this.getSubtest(question.subtestId);
        return `${question.prompt} ${subtest.name}`.toLowerCase().includes(needle);
      })
      .sort((left, right) => {
        const subtestOrder = this.getSubtest(left.subtestId).position - this.getSubtest(right.subtestId).position;
        return subtestOrder || left.position - right.position;
      });
    const total = filtered.length;
    const start = (query.page - 1) * query.pageSize;
    const items = filtered.slice(start, start + query.pageSize).map((question) => {
      const subtest = this.getSubtest(question.subtestId);
      return {
        ...this.toPublicQuestion(question),
        tryoutId: seed.tryout.id,
        tryoutTitle: seed.tryout.title,
        subtestId: subtest.id,
        subtestName: subtest.name,
      };
    });
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async verifyToken(tryoutId: string, token: string): Promise<boolean> {
    return Boolean(this.findValidToken(tryoutId, token));
  }

  async startAttempt(userId: string, tryoutId: string, subtestId: string, token: string): Promise<StartAttemptResponse> {
    if (tryoutId !== seed.tryout.id || !seed.tryout.isPublished) {
      throw new HttpError(404, 'TRYOUT_NOT_FOUND', 'Try out tidak ditemukan.');
    }
    const subtest = this.getSubtest(subtestId);
    const questionCount = this.activeQuestions(subtestId).length;
    if (questionCount === 0) throw new HttpError(409, 'NO_QUESTIONS', 'Subtes belum memiliki soal aktif.');
    const tokenRecord = this.findValidToken(tryoutId, token);
    if (!tokenRecord) throw new HttpError(403, 'INVALID_TOKEN', 'Token tidak valid, kedaluwarsa, atau kuotanya habis.');

    const startedAt = this.now();
    const endsAt = new Date(startedAt.getTime() + subtest.durationSeconds * 1000);
    const attempt: AttemptRecord = {
      id: randomUUID(),
      userId,
      tryoutId,
      subtestId,
      tokenId: tokenRecord.id,
      status: 'in_progress',
      startedAt,
      endsAt,
      submittedAt: null,
      score: null,
      correctCount: null,
      totalQuestions: questionCount,
      answers: new Map(),
    };
    tokenRecord.usedCount += 1;
    this.attempts.set(attempt.id, attempt);
    return { attemptId: attempt.id, endsAt: endsAt.toISOString(), serverTime: startedAt.toISOString() };
  }

  async getAttemptQuestions(userId: string, attemptId: string): Promise<AttemptQuestions> {
    const attempt = this.getOwnedAttempt(userId, attemptId);
    if (attempt.status === 'submitted') throw new HttpError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Attempt sudah dikumpulkan.');
    if (this.now().getTime() >= attempt.endsAt.getTime()) {
      throw new HttpError(409, 'ATTEMPT_EXPIRED', 'Waktu attempt telah habis. Kumpulkan untuk melihat hasil.');
    }
    return {
      attemptId: attempt.id,
      tryoutTitle: seed.tryout.title,
      subtestName: this.getSubtest(attempt.subtestId).name,
      startedAt: attempt.startedAt.toISOString(),
      endsAt: attempt.endsAt.toISOString(),
      serverTime: this.now().toISOString(),
      questions: this.activeQuestions(attempt.subtestId).map((question) => this.toPublicQuestion(question)),
      answers: Object.fromEntries(attempt.answers),
    };
  }

  async saveAnswer(userId: string, attemptId: string, questionId: string, selectedOption: number): Promise<void> {
    const attempt = this.getOwnedAttempt(userId, attemptId);
    if (attempt.status === 'submitted') throw new HttpError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Attempt sudah dikumpulkan.');
    if (this.now().getTime() >= attempt.endsAt.getTime()) {
      throw new HttpError(409, 'ATTEMPT_EXPIRED', 'Waktu habis. Jawaban terakhir tidak dapat diubah.');
    }
    const question = this.activeQuestions(attempt.subtestId).find((item) => item.id === questionId);
    if (!question || selectedOption < 0 || selectedOption >= question.options.length) {
      throw new HttpError(400, 'INVALID_ANSWER', 'Soal atau pilihan jawaban tidak valid.');
    }
    attempt.answers.set(questionId, selectedOption);
  }

  async submitAttempt(userId: string, attemptId: string): Promise<AttemptResult> {
    const attempt = this.getOwnedAttempt(userId, attemptId);
    if (attempt.status === 'submitted') return this.buildResult(attempt);
    const questions = this.activeQuestions(attempt.subtestId);
    const correctCount = questions.reduce((total, question) => (
      total + (attempt.answers.get(question.id) === question.correctOption ? 1 : 0)
    ), 0);
    attempt.totalQuestions = questions.length;
    attempt.correctCount = correctCount;
    attempt.score = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    attempt.status = 'submitted';
    attempt.submittedAt = this.now();
    return this.buildResult(attempt);
  }

  async getAttemptResult(userId: string, attemptId: string): Promise<AttemptResult> {
    const attempt = this.getOwnedAttempt(userId, attemptId);
    if (attempt.status === 'in_progress' && this.now().getTime() >= attempt.endsAt.getTime()) {
      return this.submitAttempt(userId, attemptId);
    }
    if (attempt.status === 'in_progress') {
      throw new HttpError(409, 'ATTEMPT_IN_PROGRESS', 'Attempt masih berjalan.');
    }
    return this.buildResult(attempt);
  }

  async listAttempts(userId: string, page: number, pageSize: number): Promise<Paginated<AttemptSummary>> {
    const filtered = [...this.attempts.values()]
      .filter((attempt) => attempt.userId === userId && attempt.status === 'submitted')
      .sort((left, right) => (right.submittedAt?.getTime() ?? 0) - (left.submittedAt?.getTime() ?? 0));
    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize).map((attempt) => this.toSummary(attempt)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getDashboard(userId: string): Promise<DashboardData> {
    const submitted = [...this.attempts.values()]
      .filter((attempt) => attempt.userId === userId && attempt.status === 'submitted')
      .sort((left, right) => (right.submittedAt?.getTime() ?? 0) - (left.submittedAt?.getTime() ?? 0));
    const scores = submitted.map((attempt) => attempt.score ?? 0);
    return {
      totalAttempts: submitted.length,
      averageScore: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
      bestScore: scores.length ? Math.max(...scores) : null,
      recent: submitted.slice(0, 5).map((attempt) => this.toSummary(attempt)),
    };
  }
}
