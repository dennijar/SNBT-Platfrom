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

export interface SubtestSummary {
  id: string;
  name: string;
  durationSeconds: number;
  questionCount: number;
  position: number;
}

export interface TryoutSummary {
  id: string;
  title: string;
  description: string;
  subtests: SubtestSummary[];
}

export interface PublicQuestion {
  id: string;
  prompt: string;
  options: string[];
  difficulty: 'Mudah' | 'Sedang' | 'Sulit';
  position: number;
}

export interface QuestionBankItem extends PublicQuestion {
  tryoutId: string;
  tryoutTitle: string;
  subtestId: string;
  subtestName: string;
}

export interface QuestionQuery {
  q?: string;
  subtestId?: string;
  difficulty?: PublicQuestion['difficulty'];
  page: number;
  pageSize: number;
}

export interface AttemptQuestions {
  attemptId: string;
  tryoutTitle: string;
  subtestName: string;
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
  correctOption: number;
  solutionSteps: string[];
  tip: string | null;
}

export interface AttemptResult {
  attemptId: string;
  tryoutId: string;
  tryoutTitle: string;
  subtestId: string;
  subtestName: string;
  status: 'submitted';
  startedAt: string;
  endsAt: string;
  submittedAt: string;
  score: number;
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
