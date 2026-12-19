import { createClient } from '@supabase/supabase-js';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import type { AuthSession, User } from '../../shared/types';
import { HttpError } from '../http';
import { captureException } from '../monitoring';
import type { AuthDriver, RegisterInput, SignUpResult } from './types';

interface SupabaseAuthConfig {
  url: string;
  anonKey: string;
  clientUrl: string;
}

function mapUser(user: SupabaseUser): User {
  const metadata = user.user_metadata as Record<string, unknown>;
  const email = user.email ?? '';
  return {
    id: user.id,
    email,
    fullName: typeof metadata.full_name === 'string' && metadata.full_name.trim()
      ? metadata.full_name
      : email.split('@')[0] || 'Siswa SNBT',
  };
}

function mapSession(session: Session): AuthSession {
  return {
    user: mapUser(session.user),
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresIn: session.expires_in,
  };
}

export class SupabaseAuthDriver implements AuthDriver {
  constructor(private readonly settings: SupabaseAuthConfig) {}

  private client() {
    return createClient(this.settings.url, this.settings.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  async signIn(email: string, password: string): Promise<AuthSession> {
    const { data, error } = await this.client().auth.signInWithPassword({ email, password });
    if (error || !data.session) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email atau kata sandi salah.');
    return mapSession(data.session);
  }

  async signUp(input: RegisterInput): Promise<SignUpResult> {
    const { data, error } = await this.client().auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { full_name: input.fullName },
        emailRedirectTo: `${this.settings.clientUrl}/login`,
      },
    });
    if (error) throw new HttpError(400, 'AUTH_ERROR', error.message);
    if (!data.user) throw new HttpError(400, 'AUTH_ERROR', 'Pendaftaran tidak dapat diproses.');
    return {
      user: mapUser(data.user),
      session: data.session ? mapSession(data.session) : null,
      requiresEmailConfirmation: !data.session,
    };
  }

  async getUser(accessToken: string): Promise<User> {
    const { data, error } = await this.client().auth.getUser(accessToken);
    if (error || !data.user) throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi berakhir. Silakan masuk kembali.');
    return mapUser(data.user);
  }

  async refreshSession(refreshToken: string): Promise<AuthSession> {
    const { data, error } = await this.client().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw new HttpError(401, 'SESSION_EXPIRED', 'Sesi refresh berakhir. Silakan masuk kembali.');
    return mapSession(data.session);
  }

  async signOut(accessToken: string): Promise<void> {
    try {
      await fetch(`${this.settings.url}/auth/v1/logout?scope=global`, {
        method: 'POST',
        headers: {
          apikey: this.settings.anonKey,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: AbortSignal.timeout(5000),
      });
    } catch (error) {
      // Cookie tetap dihapus route meskipun revocation jaringan gagal.
      captureException(error);
    }
  }
}
