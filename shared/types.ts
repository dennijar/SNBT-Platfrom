import type { ScoringMode, SourceType, TrackId } from './tracks';

export interface User {
  id: string;
  email: string;
  fullName: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: User;
  requiresEmailConfirmation?: boolean;
}

export interface SourceAttribution {
  sourceType: SourceType;
  sourceName: string;
  sourceUrl: string | null;
  licenseNote: string;
  licenseUrl: string | null;
}

export interface SubtestSummary {
  id: string;
  name: string;
  durationSeconds: number;
  questionCount: number;
  position: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
  officialQuestionCount: number | null;
}

export interface TryoutSummary extends SourceAttribution {
  id: string;
  title: string;
  description: string;
  track: TrackId;
  frameworkYear: number;
  referenceName: string | null;
  referenceUrl: string | null;
  officialTotalQuestions: number | null;
  officialDurationSeconds: number | null;
  subtests: SubtestSummary[];
}

export interface PublicQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  position: number;
}

export interface QuestionBankItem extends PublicQuestion, SourceAttribution {
  /** Kode provenance aman untuk penelusuran; tidak setara dengan kunci jawaban. */
  sourceCode: string | null;
  tryoutId: string;
  tryoutTitle: string;
  subtestId: string;
  subtestName: string;
  track: TrackId;
  frameworkYear: number;
}

export interface QuestionQuery {
  q?: string;
  subtestId?: string;
  tryoutId?: string;
  track?: TrackId;
  difficulty?: PublicQuestion['difficulty'];
  page: number;
  pageSize: number;
}

export interface AttemptQuestions extends SourceAttribution {
  attemptId: string;
  tryoutId: string;
  tryoutTitle: string;
  subtestName: string;
  track: TrackId;
  frameworkYear: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
  startedAt: string;
  endsAt: string;
  serverTime: string;
  questions: PublicQuestion[];
  answers: Record<string, number>;
}

export interface StartAttemptResponse {
  attemptId: string;
  endsAt: string;
  serverTime: string;
}

export interface ReviewQuestion extends PublicQuestion {
  /** Ditampilkan hanya pada review setelah submit, bukan payload exam. */
  sourceCode: string | null;
  correctOption: number;
  optionScores: number[] | null;
  solutionSteps: string[];
  tip: string | null;
}

export interface AttemptResult extends SourceAttribution {
  attemptId: string;
  tryoutId: string;
  tryoutTitle: string;
  subtestId: string;
  subtestName: string;
  track: TrackId;
  frameworkYear: number;
  scoringMode: ScoringMode;
  pointsPerQuestion: number;
  rawScore: number;
  maxScore: number;
  status: 'submitted';
  startedAt: string;
  endsAt: string;
  submittedAt: string;
  /** Persentase latihan yang dibulatkan; bukan skor resmi/IRT. */
  score: number;
  /** Binary: jawaban benar. Weighted: jawaban dengan poin maksimum. */
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  answers: Record<string, number>;
  questions: ReviewQuestion[];
}

export interface AttemptSummary {
  attemptId: string;
  tryoutTitle: string;
  subtestName: string;
  track: TrackId;
  frameworkYear: number;
  scoringMode: ScoringMode;
  rawScore: number;
  maxScore: number;
  submittedAt: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardData {
  totalAttempts: number;
  averageScore: number | null;
  bestScore: number | null;
  recent: AttemptSummary[];
  learningCompleted: number;
  learningTotal: number;
  trackAttemptCounts: Record<TrackId, number>;
}

export interface LearningResource {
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
  completed: boolean;
  completedAt: string | null;
}

export interface MajorProgram {
  id: string;
  university: string;
  program: string;
  level: 'S1' | 'D3' | 'D4';
  applicants: number;
  accepted: number;
  year: number;
  sourceName: string;
  sourceUrl: string;
  sourceUpdatedAt: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
