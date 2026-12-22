import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import seedJson from '../../supabase/seed/seed-data.json';
import type {
  AttemptQuestions,
  AttemptResult,
  AttemptSummary,
  DashboardData,
  LearningResource,
  Paginated,
  PublicQuestion,
  QuestionBankItem,
  QuestionQuery,
  StartAttemptResponse,
  TryoutSummary,
} from '../../shared/types';
import type { ScoringMode, SourceType, TrackId } from '../../shared/tracks';
import { HttpError } from '../http';
import type { DataDriver } from './types';

interface SeedQuestion {
  id: string;
  subtestId: string;
  sourceCode: string | null;
  prompt: string;
  options: string[];
  correctOption: number;
  optionScores: number[] | null;
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  solutionSteps: string[];
  tip: string | null;
  position: number;
  isActive: boolean;
}

interface SeedSubtest {
  id: string;
  name: string;
  durationSeconds: number;
  position: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
  officialQuestionCount: number | null;
}

interface SeedToken {
  id: string;
  token: string;
  expiresAt: string;
  maxUses: number;
}

interface SeedTryout {
  id: string;
  title: string;
  description: string;
  track: TrackId;
  frameworkYear: number;
  sourceType: SourceType;
  sourceName: string;
  sourceUrl: string | null;
  licenseNote: string;
  licenseUrl: string | null;
  referenceName: string | null;
  referenceUrl: string | null;
  officialTotalQuestions: number | null;
  officialDurationSeconds: number | null;
  isPublished: boolean;
  accessTokens: SeedToken[];
  subtests: SeedSubtest[];
  questions: SeedQuestion[];
}

interface SeedLearningResource {
  id: string;
  track: TrackId;
  subtestKey: string;
  subtestName: string;
  title: string;
  description: string;
  resourceType: SourceType;
  frameworkYear: number | null;
  sourceName: string;
  sourceUrl: string;
  licenseNote: string;
  licenseUrl: string | null;
  estimatedMinutes: number;
  position: number;
  isActive: boolean;
}

interface SeedData {
  tryouts: SeedTryout[];
  learningResources: SeedLearningResource[];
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
  rawScore: number | null;
  maxScore: number | null;
  correctCount: number | null;
  totalQuestions: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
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
  private readonly learningProgress = new Map<string, Map<string, string>>();

  constructor(private readonly clock: () => Date = () => new Date()) {
    this.tokens = seed.tryouts.flatMap((tryout) => tryout.accessTokens.map((token) => ({
      id: token.id,
      tryoutId: tryout.id,
      hash: hashToken(token.token),
      expiresAt: new Date(token.expiresAt),
      maxUses: token.maxUses,
      usedCount: 0,
      active: true,
    })));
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

  private getTryout(tryoutId: string) {
    const tryout = seed.tryouts.find((item) => item.id === tryoutId);
    if (!tryout) throw new HttpError(404, 'TRYOUT_NOT_FOUND', 'Try out tidak ditemukan.');
    return tryout;
  }

  private getSubtest(subtestId: string) {
    for (const tryout of seed.tryouts) {
      const subtest = tryout.subtests.find((item) => item.id === subtestId);
      if (subtest) return { tryout, subtest };
    }
    throw new HttpError(404, 'SUBTEST_NOT_FOUND', 'Subtes tidak ditemukan.');
  }

  private activeQuestions(subtestId: string) {
    return seed.tryouts.flatMap((tryout) => tryout.questions)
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
    if (attempt.status !== 'submitted' || !attempt.submittedAt || attempt.score === null
      || attempt.correctCount === null || attempt.rawScore === null || attempt.maxScore === null) {
      throw new HttpError(409, 'ATTEMPT_IN_PROGRESS', 'Attempt belum dikumpulkan.');
    }
    const tryout = this.getTryout(attempt.tryoutId);
    return {
      attemptId: attempt.id,
      tryoutTitle: tryout.title,
      subtestName: this.getSubtest(attempt.subtestId).subtest.name,
      track: tryout.track,
      frameworkYear: tryout.frameworkYear,
      scoringMode: attempt.scoringMode,
      rawScore: attempt.rawScore,
      maxScore: attempt.maxScore,
      submittedAt: attempt.submittedAt.toISOString(),
      score: attempt.score,
      correctCount: attempt.correctCount,
      totalQuestions: attempt.totalQuestions,
    };
  }

  private buildResult(attempt: AttemptRecord): AttemptResult {
    if (attempt.status !== 'submitted' || !attempt.submittedAt || attempt.score === null
      || attempt.correctCount === null || attempt.rawScore === null || attempt.maxScore === null) {
      throw new HttpError(409, 'ATTEMPT_IN_PROGRESS', 'Attempt belum dikumpulkan.');
    }
    const tryout = this.getTryout(attempt.tryoutId);
    const subtest = this.getSubtest(attempt.subtestId).subtest;
    const questions = this.activeQuestions(attempt.subtestId).map((question) => ({
      ...this.toPublicQuestion(question),
      sourceCode: question.sourceCode,
      correctOption: question.correctOption,
      optionScores: question.optionScores ? [...question.optionScores] : null,
      solutionSteps: [...question.solutionSteps],
      tip: question.tip,
    }));
    const effectiveEnd = Math.min(attempt.submittedAt.getTime(), attempt.endsAt.getTime());
    return {
      attemptId: attempt.id,
      tryoutId: attempt.tryoutId,
      tryoutTitle: tryout.title,
      subtestId: attempt.subtestId,
      subtestName: subtest.name,
      track: tryout.track,
      frameworkYear: tryout.frameworkYear,
      sourceType: tryout.sourceType,
      sourceName: tryout.sourceName,
      sourceUrl: tryout.sourceUrl,
      licenseNote: tryout.licenseNote,
      licenseUrl: tryout.licenseUrl,
      scoringMode: attempt.scoringMode,
      pointsPerQuestion: attempt.pointsPerQuestion,
      rawScore: attempt.rawScore,
      maxScore: attempt.maxScore,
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
    return seed.tryouts.filter((tryout) => tryout.isPublished).map((tryout) => ({
      id: tryout.id,
      title: tryout.title,
      description: tryout.description,
      track: tryout.track,
      frameworkYear: tryout.frameworkYear,
      sourceType: tryout.sourceType,
      sourceName: tryout.sourceName,
      sourceUrl: tryout.sourceUrl,
      licenseNote: tryout.licenseNote,
      licenseUrl: tryout.licenseUrl,
      referenceName: tryout.referenceName,
      referenceUrl: tryout.referenceUrl,
      officialTotalQuestions: tryout.officialTotalQuestions,
      officialDurationSeconds: tryout.officialDurationSeconds,
      subtests: tryout.subtests.slice().sort((left, right) => left.position - right.position).map((subtest) => ({
        id: subtest.id,
        name: subtest.name,
        durationSeconds: subtest.durationSeconds,
        position: subtest.position,
        scoringMode: subtest.scoringMode,
        pointsPerQuestion: subtest.pointsPerQuestion,
        officialQuestionCount: subtest.officialQuestionCount,
        questionCount: this.activeQuestions(subtest.id).length,
      })),
    }));
  }

  async listQuestions(query: QuestionQuery): Promise<Paginated<QuestionBankItem>> {
    const needle = query.q?.trim().toLowerCase();
    const filtered = seed.tryouts
      .filter((tryout) => tryout.isPublished)
      .filter((tryout) => !query.track || tryout.track === query.track)
      .filter((tryout) => !query.tryoutId || tryout.id === query.tryoutId)
      .flatMap((tryout) => tryout.questions
        .filter((question) => question.isActive)
        .filter((question) => !query.subtestId || question.subtestId === query.subtestId)
        .filter((question) => !query.difficulty || question.difficulty === query.difficulty)
        .filter((question) => {
          if (!needle) return true;
          const subtest = this.getSubtest(question.subtestId).subtest;
          return `${question.prompt} ${subtest.name} ${tryout.title}`.toLowerCase().includes(needle);
        })
        .map((question) => ({ tryout, question })))
      .sort((left, right) => {
        const tryoutOrder = seed.tryouts.indexOf(left.tryout) - seed.tryouts.indexOf(right.tryout);
        const subtestOrder = this.getSubtest(left.question.subtestId).subtest.position
          - this.getSubtest(right.question.subtestId).subtest.position;
        return tryoutOrder || subtestOrder || left.question.position - right.question.position;
      });
    const total = filtered.length;
    const start = (query.page - 1) * query.pageSize;
    const items = filtered.slice(start, start + query.pageSize).map(({ tryout, question }) => {
      const subtest = this.getSubtest(question.subtestId).subtest;
      return {
        ...this.toPublicQuestion(question),
        sourceCode: question.sourceCode,
        tryoutId: tryout.id,
        tryoutTitle: tryout.title,
        subtestId: subtest.id,
        subtestName: subtest.name,
        track: tryout.track,
        frameworkYear: tryout.frameworkYear,
        sourceType: tryout.sourceType,
        sourceName: tryout.sourceName,
        sourceUrl: tryout.sourceUrl,
        licenseNote: tryout.licenseNote,
        licenseUrl: tryout.licenseUrl,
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
    const tryout = this.getTryout(tryoutId);
    if (!tryout.isPublished) throw new HttpError(404, 'TRYOUT_NOT_FOUND', 'Try out tidak ditemukan.');
    const subtest = tryout.subtests.find((item) => item.id === subtestId);
    if (!subtest) throw new HttpError(404, 'SUBTEST_NOT_FOUND', 'Subtes tidak ditemukan.');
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
      rawScore: null,
      maxScore: null,
      correctCount: null,
      totalQuestions: questionCount,
      scoringMode: subtest.scoringMode,
      pointsPerQuestion: subtest.pointsPerQuestion,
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
    const tryout = this.getTryout(attempt.tryoutId);
    return {
      attemptId: attempt.id,
      tryoutId: attempt.tryoutId,
      tryoutTitle: tryout.title,
      subtestName: this.getSubtest(attempt.subtestId).subtest.name,
      track: tryout.track,
      frameworkYear: tryout.frameworkYear,
      sourceType: tryout.sourceType,
      sourceName: tryout.sourceName,
      sourceUrl: tryout.sourceUrl,
      licenseNote: tryout.licenseNote,
      licenseUrl: tryout.licenseUrl,
      scoringMode: attempt.scoringMode,
      pointsPerQuestion: attempt.pointsPerQuestion,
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
    if (!question || !Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption >= question.options.length) {
      throw new HttpError(400, 'INVALID_ANSWER', 'Soal atau pilihan jawaban tidak valid.');
    }
    attempt.answers.set(questionId, selectedOption);
  }

  private calculateScore(attempt: AttemptRecord) {
    const questions = this.activeQuestions(attempt.subtestId);
    let rawScore = 0;
    let correctCount = 0;
    const maxScore = questions.length * attempt.pointsPerQuestion;
    for (const question of questions) {
      const selected = attempt.answers.get(question.id);
      if (selected === undefined) continue;
      if (attempt.scoringMode === 'weighted') {
        const value = question.optionScores?.[selected] ?? 0;
        rawScore += value;
        if (value === attempt.pointsPerQuestion) correctCount += 1;
      } else if (selected === question.correctOption) {
        rawScore += attempt.pointsPerQuestion;
        correctCount += 1;
      }
    }
    return {
      rawScore,
      maxScore,
      correctCount,
      totalQuestions: questions.length,
      score: maxScore > 0 ? Math.round((rawScore / maxScore) * 100) : 0,
    };
  }

  async submitAttempt(userId: string, attemptId: string): Promise<AttemptResult> {
    const attempt = this.getOwnedAttempt(userId, attemptId);
    if (attempt.status === 'submitted') return this.buildResult(attempt);
    const calculated = this.calculateScore(attempt);
    attempt.totalQuestions = calculated.totalQuestions;
    attempt.correctCount = calculated.correctCount;
    attempt.rawScore = calculated.rawScore;
    attempt.maxScore = calculated.maxScore;
    attempt.score = calculated.score;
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
    const trackAttemptCounts: Record<TrackId, number> = { cpns: 0, kedinasan: 0, snbt: 0 };
    for (const attempt of submitted) trackAttemptCounts[this.getTryout(attempt.tryoutId).track] += 1;
    const activeResourceIds = new Set(seed.learningResources.filter((resource) => resource.isActive).map((resource) => resource.id));
    const completed = this.learningProgress.get(userId);
    const learningCompleted = completed ? [...completed.keys()].filter((id) => activeResourceIds.has(id)).length : 0;
    return {
      totalAttempts: submitted.length,
      averageScore: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
      bestScore: scores.length ? Math.max(...scores) : null,
      recent: submitted.slice(0, 5).map((attempt) => this.toSummary(attempt)),
      learningCompleted,
      learningTotal: activeResourceIds.size,
      trackAttemptCounts,
    };
  }

  async listLearningResources(userId: string, track?: TrackId): Promise<LearningResource[]> {
    const completed = this.learningProgress.get(userId);
    return seed.learningResources
      .filter((resource) => resource.isActive && (!track || resource.track === track))
      .sort((left, right) => left.position - right.position)
      .map((resource) => ({
        id: resource.id,
        track: resource.track,
        subtestKey: resource.subtestKey,
        subtestName: resource.subtestName,
        title: resource.title,
        description: resource.description,
        resourceType: resource.resourceType,
        frameworkYear: resource.frameworkYear,
        sourceName: resource.sourceName,
        sourceUrl: resource.sourceUrl,
        licenseNote: resource.licenseNote,
        licenseUrl: resource.licenseUrl,
        estimatedMinutes: resource.estimatedMinutes,
        position: resource.position,
        completed: completed?.has(resource.id) ?? false,
        completedAt: completed?.get(resource.id) ?? null,
      }));
  }

  async setLearningResourceCompleted(userId: string, resourceId: string, completed: boolean): Promise<void> {
    const resource = seed.learningResources.find((item) => item.id === resourceId && item.isActive);
    if (!resource) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Materi belajar tidak ditemukan.');
    const progress = this.learningProgress.get(userId) ?? new Map<string, string>();
    if (completed) progress.set(resourceId, this.now().toISOString());
    else progress.delete(resourceId);
    this.learningProgress.set(userId, progress);
  }
}
