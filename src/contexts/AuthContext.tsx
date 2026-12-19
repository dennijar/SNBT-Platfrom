import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthResponse, User } from '../../shared/types';
import { ApiError, api } from '../lib/api';

interface LoginInput {
  email: string;
  password: string;
}

interface RegisterInput extends LoginInput {
  fullName: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  login(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<boolean>;
  logout(): Promise<void>;
  reload(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<{ user: User | null }>('/api/auth/session', {}, true);
      setUser(response.user);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setUser(null);
      } else {
        setError(caught instanceof Error ? caught.message : 'Autentikasi tidak dapat dimuat.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const login = useCallback(async (input: LoginInput) => {
    const response = await api.post<{ user: User }>('/api/auth/login', input, true);
    setUser(response.user);
    setError(null);
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const response = await api.post<AuthResponse>('/api/auth/register', input, true);
    if (!response.requiresEmailConfirmation) setUser(response.user);
    return Boolean(response.requiresEmailConfirmation);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout', {}, true);
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({ user, loading, error, login, register, logout, reload }), [user, loading, error, login, register, logout, reload]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return context;
}
