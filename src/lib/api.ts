import type { ApiErrorBody } from '../../shared/types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions extends RequestInit {
  skipAuthRetry?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { skipAuthRetry = false, headers, body, ...init } = options;
  const request = async () => {
    const response = await fetch(path, {
      ...init,
      credentials: 'include',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body,
    });
    const payload = await response.json().catch(() => null) as unknown;
    if (!response.ok) {
      const errorBody = payload as ApiErrorBody | null;
      throw new ApiError(
        response.status,
        errorBody?.error?.code ?? 'REQUEST_FAILED',
        errorBody?.error?.message ?? `Request gagal (${response.status}).`,
        errorBody?.error?.details,
      );
    }
    return payload as T;
  };

  try {
    return await request();
  } catch (error) {
    const authEndpointsWithoutRetry = ['/api/auth/login', '/api/auth/register', '/api/auth/session', '/api/auth/refresh', '/api/auth/logout'];
    const canRefresh = error instanceof ApiError
      && error.status === 401
      && !skipAuthRetry
      && !authEndpointsWithoutRetry.includes(path);
    if (!canRefresh) throw error;

    const refreshResponse = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!refreshResponse.ok) throw error;
    return request();
  }
}

function jsonBody(value: unknown) {
  return JSON.stringify(value ?? {});
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, value?: unknown, skipAuthRetry = false) => apiFetch<T>(path, {
    method: 'POST',
    body: jsonBody(value),
    skipAuthRetry,
  }),
  put: <T>(path: string, value?: unknown) => apiFetch<T>(path, {
    method: 'PUT',
    body: jsonBody(value),
  }),
};
