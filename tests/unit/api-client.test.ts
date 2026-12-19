import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from '../../src/lib/api';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const unauthorized = () => jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Silakan masuk.' } });

afterEach(() => { vi.unstubAllGlobals(); });

describe('apiFetch refresh session', () => {
  it('me-refresh sesi saat /me kedaluwarsa lalu mengulang request asli', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 'u1' } }))
      .mockResolvedValueOnce(jsonResponse(200, { user: { id: 'u1', email: 'a@example.test' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/auth/me')).resolves.toEqual({ user: { id: 'u1', email: 'a@example.test' } });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/refresh');
    expect(fetchMock.mock.calls[2][0]).toBe('/api/auth/me');
  });

  it('tidak mencoba refresh setelah kredensial login ditolak', async () => {
    const fetchMock = vi.fn().mockResolvedValue(unauthorized());
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/api/auth/login', { method: 'POST', body: '{}', skipAuthRetry: true }))
      .rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('melempar error 401 asli jika refresh juga ditolak', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(jsonResponse(401, { error: { code: 'SESSION_EXPIRED', message: 'Refresh berakhir.' } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/api/dashboard')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tidak me-refresh untuk error selain 401', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(403, { error: { code: 'INVALID_TOKEN', message: 'Token salah.' } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/api/tokens/verify', { method: 'POST', body: '{}' }))
      .rejects.toMatchObject({ status: 403, code: 'INVALID_TOKEN' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
