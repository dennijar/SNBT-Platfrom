import type {
  AttemptQuestions,
  AttemptResult,
  AttemptSummary,
  AuthSession,
  DashboardData,
  LearningResource,
  Paginated,
  QuestionBankItem,
  QuestionQuery,
  StartAttemptResponse,
  TryoutSummary,
  User,
} from '../../shared/types';
import type { TrackId } from '../../shared/tracks';

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
}

export interface SignUpResult {
  user: User;
  session: AuthSession | null;
  requiresEmailConfirmation: boolean;
}

export interface AuthDriver {
  signIn(email: string, password: string): Promise<AuthSession>;
  signUp(input: RegisterInput): Promise<SignUpResult>;
  getUser(accessToken: string): Promise<User>;
  refreshSession(refreshToken: string): Promise<AuthSession>;
  signOut(accessToken: string, refreshToken?: string): Promise<void>;
}

export interface DataDriver {
  listTryouts(): Promise<TryoutSummary[]>;
  listQuestions(query: QuestionQuery): Promise<Paginated<QuestionBankItem>>;
  verifyToken(tryoutId: string, token: string): Promise<boolean>;
  startAttempt(userId: string, tryoutId: string, subtestId: string, token: string): Promise<StartAttemptResponse>;
  getAttemptQuestions(userId: string, attemptId: string): Promise<AttemptQuestions>;
  saveAnswer(userId: string, attemptId: string, questionId: string, selectedOption: number): Promise<void>;
  submitAttempt(userId: string, attemptId: string): Promise<AttemptResult>;
  getAttemptResult(userId: string, attemptId: string): Promise<AttemptResult>;
  listAttempts(userId: string, page: number, pageSize: number): Promise<Paginated<AttemptSummary>>;
  getDashboard(userId: string): Promise<DashboardData>;
  listLearningResources(userId: string, track?: TrackId): Promise<LearningResource[]>;
  setLearningResourceCompleted(userId: string, resourceId: string, completed: boolean): Promise<void>;
}

export interface Services {
  driverName: 'memory' | 'supabase';
  auth: AuthDriver;
  createDataDriver(accessToken: string): DataDriver;
}
