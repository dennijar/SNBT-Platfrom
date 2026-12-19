import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { AuthSession, User } from '../../shared/types';
import { HttpError } from '../http';
import type { AuthDriver, RegisterInput, SignUpResult } from './types';

interface UserRecord {
  user: User;
  salt: string;
  passwordHash: Buffer;
}

interface AccessRecord {
  userId: string;
  expiresAt: number;
  refreshToken: string;
}

interface RefreshRecord {
  userId: string;
  expiresAt: number;
  accessToken: string;
}

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class MemoryAuthDriver implements AuthDriver {
  private readonly users = new Map<string, UserRecord>();
  private readonly accessSessions = new Map<string, AccessRecord>();
  private readonly refreshSessions = new Map<string, RefreshRecord>();

  constructor(email = 'siswa@example.test', password = 'Belajar123!', fullName = 'Siswa Development') {
    const user: User = { id: randomUUID(), email, fullName };
    this.users.set(email.toLowerCase(), this.createUserRecord(user, password));
  }

  private createUserRecord(user: User, password: string): UserRecord {
    const salt = randomBytes(16).toString('hex');
    return { user, salt, passwordHash: scryptSync(password, salt, 64) };
  }

  private verifyPassword(record: UserRecord, password: string) {
    const candidate = scryptSync(password, record.salt, 64);
    return timingSafeEqual(candidate, record.passwordHash);
  }

  private createSession(user: User): AuthSession {
    const accessToken = randomBytes(32).toString('base64url');
    const refreshToken = randomBytes(32).toString('base64url');
    const now = Date.now();
    this.accessSessions.set(accessToken, {
      userId: user.id,
      expiresAt: now + ACCESS_TTL_SECONDS * 1000,
      refreshToken,
    });
    this.refreshSessions.set(refreshToken, {
      userId: user.id,
      expiresAt: now + REFRESH_TTL_MS,
      accessToken,
    });
    return { user, accessToken, refreshToken, expiresIn: ACCESS_TTL_SECONDS };
  }

  private findUser(userId: string) {
    const record = [...this.users.values()].find((item) => item.user.id === userId);
    if (!record) throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi tidak valid. Silakan masuk kembali.');
    return record.user;
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    const record = this.users.get(email.trim().toLowerCase());
    if (!record || !this.verifyPassword(record, password)) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi salah.');
    }
    return this.createSession(record.user);
  }

  async signUp(input: RegisterInput): Promise<SignUpResult> {
    const email = input.email.trim().toLowerCase();
    if (this.users.has(email)) throw new HttpError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar.');
    const user: User = { id: randomUUID(), email, fullName: input.fullName };
    this.users.set(email, this.createUserRecord(user, input.password));
    return { user, session: this.createSession(user), requiresEmailConfirmation: false };
  }

  async getUser(accessToken: string): Promise<User> {
    const session = this.accessSessions.get(accessToken);
    if (!session || session.expiresAt <= Date.now()) {
      throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi berakhir. Silakan refresh atau masuk kembali.');
    }
    return this.findUser(session.userId);
  }

  async refreshSession(refreshToken: string): Promise<AuthSession> {
    const record = this.refreshSessions.get(refreshToken);
    if (!record || record.expiresAt <= Date.now()) {
      throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi refresh berakhir. Silakan masuk kembali.');
    }
    this.accessSessions.delete(record.accessToken);
    this.refreshSessions.delete(refreshToken);
    return this.createSession(this.findUser(record.userId));
  }

  async signOut(accessToken: string, refreshToken?: string): Promise<void> {
    const access = this.accessSessions.get(accessToken);
    this.accessSessions.delete(accessToken);
    this.refreshSessions.delete(refreshToken ?? access?.refreshToken ?? '');
  }
}
