import { generateKeyPairSync, sign as signData } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/app';
import { loadConfig } from '../../server/config';
import { SupabaseAuthDriver } from '../../server/drivers/supabase-auth';
import { createServices } from '../../server/services';
import { SupabaseServerAdapter } from '../../server/supabase-server';

const PROJECT_URL = 'https://example.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_unit_test_key_123456';
const LEGACY_KEY = 'legacy-anon-key-1234567890';
const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const KEY_ID = 'unit-test-signing-key';

let privateKey: KeyObject;
let otherPrivateKey: KeyObject;
let publicJwk: Record<string, unknown>;

function inlineJwks() {
  return JSON.stringify({ keys: [publicJwk] });
}

function makeAdapter() {
  return new SupabaseServerAdapter({
    url: PROJECT_URL,
    publishableKey: PUBLISHABLE_KEY,
    jwks: inlineJwks(),
  });
}

function makeServices() {
  return createServices(loadConfig({
    NODE_ENV: 'test',
    DATA_DRIVER: 'supabase',
    SUPABASE_URL: PROJECT_URL,
    SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
    SUPABASE_JWKS: inlineJwks(),
    ALLOW_DEMO_MODE: 'false',
    ALLOW_DEV_AUTH: 'false',
  }));
}

function signToken(claims: Record<string, unknown> = {}, signingKey: KeyObject = privateKey, kid = KEY_ID) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'RS256', typ: 'JWT', kid });
  const payload = encode({
    sub: USER_ID,
    aud: 'authenticated',
    iss: `${PROJECT_URL}/auth/v1`,
    exp: now + 3600,
    iat: now,
    role: 'authenticated',
    email: 'siswa@example.test',
    user_metadata: { full_name: 'Siswa Server' },
    ...claims,
  });
  const input = `${header}.${payload}`;
  const signature = signData('RSA-SHA256', Buffer.from(input), signingKey).toString('base64url');
  return `${input}.${signature}`;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function authUser() {
  return {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'siswa@example.test',
    email_confirmed_at: '2026-01-01T00:00:00Z',
    user_metadata: { full_name: 'Siswa Server' },
    app_metadata: { provider: 'email', providers: ['email'] },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function authSession(accessToken: string, refreshToken: string) {
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: 3600,
    token_type: 'bearer',
    user: authUser(),
  };
}

function makeHttpApp() {
  const settings = loadConfig({
    NODE_ENV: 'test',
    DATA_DRIVER: 'supabase',
    SUPABASE_URL: PROJECT_URL,
    SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
    SUPABASE_JWKS: inlineJwks(),
    CLIENT_URL: 'http://localhost:3000',
    ALLOW_DEMO_MODE: 'false',
    ALLOW_DEV_AUTH: 'false',
  });
  return createApp(createServices(settings), settings);
}

beforeAll(() => {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const otherPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKey = pair.privateKey;
  otherPrivateKey = otherPair.privateKey;
  publicJwk = {
    ...pair.publicKey.export({ format: 'jwk' }),
    kid: KEY_ID,
    alg: 'RS256',
    use: 'sig',
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('@supabase/server integration', () => {
  it('memvalidasi konfigurasi JWKS sebelum server menerima request', () => {
    expect(() => new SupabaseServerAdapter({
      url: PROJECT_URL,
      publishableKey: PUBLISHABLE_KEY,
      jwksUrl: 'http://example.com/jwks.json',
    })).toThrow(/HTTPS/);
    expect(() => new SupabaseServerAdapter({
      url: PROJECT_URL,
      publishableKey: PUBLISHABLE_KEY,
      jwks: 'not-json',
    })).toThrow(/JSON JWKS/);
    expect(() => new SupabaseServerAdapter({
      url: PROJECT_URL,
      publishableKey: PUBLISHABLE_KEY,
      jwks: '{}',
    })).toThrow(/keys/);
  });

  it('memverifikasi JWT dengan JWKS inline dan membaca identitas pengguna', async () => {
    const claims = await makeAdapter().verifyUser(signToken());
    expect(claims).toMatchObject({
      id: USER_ID,
      role: 'authenticated',
      email: 'siswa@example.test',
      userMetadata: { full_name: 'Siswa Server' },
    });
  });

  it('menolak audience/issuer salah, token kedaluwarsa, signature salah, dan JWT legacy tanpa kid', async () => {
    const adapter = makeAdapter();
    await expect(adapter.verifyUser(signToken({ aud: 'project-lain' }))).rejects.toMatchObject({ status: 401 });
    await expect(adapter.verifyUser(signToken({ iss: 'https://other.supabase.co/auth/v1' }))).rejects.toMatchObject({ status: 401 });
    await expect(adapter.verifyUser(signToken({ exp: Math.floor(Date.now() / 1000) - 60 }))).rejects.toMatchObject({ status: 401 });
    await expect(adapter.verifyUser(signToken({}, otherPrivateKey))).rejects.toMatchObject({ status: 401 });
    await expect(adapter.verifyUser(signToken({}, privateKey, ''))).rejects.toMatchObject({ status: 401 });
  });

  it('memakai adapter untuk auth dan client RPC user-scoped melalui createServices', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);
    const services = makeServices();
    const token = signToken();

    await expect(services.auth.getUser(token)).resolves.toEqual({
      id: USER_ID,
      email: 'siswa@example.test',
      fullName: 'Siswa Server',
    });
    await expect(services.createDataDriver(token).listTryouts()).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [input, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(input)).toBe(`${PROJECT_URL}/rest/v1/rpc/list_tryouts`);
    const headers = new Headers(init.headers);
    expect(headers.get('apikey')).toBe(PUBLISHABLE_KEY);
    expect(headers.get('authorization')).toBe(`Bearer ${token}`);
    expect(headers.get('x-client-info')).toContain('supabase-server');
  });

  it('menolak role bukan authenticated dan memetakan JWT tidak valid menjadi sesi berakhir', async () => {
    const driver = new SupabaseAuthDriver({
      url: PROJECT_URL,
      apiKey: PUBLISHABLE_KEY,
      clientUrl: 'http://localhost:3000',
      server: makeAdapter(),
    });
    await expect(driver.getUser(signToken({ role: 'anon' }))).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_EXPIRED',
    });
    await expect(driver.getUser(signToken({}, otherPrivateKey))).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_EXPIRED',
    });
  });

  it('memetakan kegagalan JWKS menjadi 503 dan menurunkan URL well-known dari project URL', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    const adapter = new SupabaseServerAdapter({ url: PROJECT_URL, publishableKey: PUBLISHABLE_KEY });
    const driver = new SupabaseAuthDriver({
      url: PROJECT_URL,
      apiKey: PUBLISHABLE_KEY,
      clientUrl: 'http://localhost:3000',
      server: adapter,
    });

    await expect(driver.getUser(signToken())).rejects.toMatchObject({
      status: 503,
      code: 'AUTH_UNAVAILABLE',
    });
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${PROJECT_URL}/auth/v1/.well-known/jwks.json`);
  });

  it('menjaga login, cookie, RPC, refresh, dan logout melalui router Express', async () => {
    const firstToken = signToken({ session_id: 'first-session' });
    const refreshedToken = signToken({ session_id: 'refreshed-session' });
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, init });
      if (url === `${PROJECT_URL}/auth/v1/token?grant_type=password`) {
        return jsonResponse(authSession(firstToken, 'refresh-one'));
      }
      if (url === `${PROJECT_URL}/auth/v1/token?grant_type=refresh_token`) {
        expect(JSON.parse(String(init?.body))).toMatchObject({ refresh_token: 'refresh-one' });
        return jsonResponse(authSession(refreshedToken, 'refresh-two'));
      }
      if (url === `${PROJECT_URL}/rest/v1/rpc/list_tryouts`) return jsonResponse([]);
      if (url === `${PROJECT_URL}/auth/v1/logout?scope=global`) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const agent = request.agent(makeHttpApp());

    const login = await agent.post('/api/auth/login').send({
      email: 'siswa@example.test',
      password: 'Belajar123!',
    });
    expect(login.status).toBe(200);
    expect(login.body.user).toEqual({
      id: USER_ID,
      email: 'siswa@example.test',
      fullName: 'Siswa Server',
    });
    expect(login.body).not.toHaveProperty('accessToken');
    const loginCookies = (login.headers['set-cookie'] as string[]).join(';');
    expect(loginCookies).toContain('snbt_access=');
    expect(loginCookies).toContain('snbt_refresh=');
    expect(loginCookies).toContain('HttpOnly');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('siswa@example.test');
    expect((await agent.get('/api/tryouts')).status).toBe(200);
    const firstRpc = requests.find(({ url }) => url.endsWith('/rpc/list_tryouts'))!;
    const firstRpcHeaders = new Headers(firstRpc.init?.headers);
    expect(firstRpcHeaders.get('apikey')).toBe(PUBLISHABLE_KEY);
    expect(firstRpcHeaders.get('authorization')).toBe(`Bearer ${firstToken}`);

    const refreshed = await agent.post('/api/auth/refresh').send({});
    expect(refreshed.status).toBe(200);
    expect((refreshed.headers['set-cookie'] as string[]).join(';')).toContain('snbt_refresh=');
    expect((await agent.get('/api/tryouts')).status).toBe(200);
    const rpcRequests = requests.filter(({ url }) => url.endsWith('/rpc/list_tryouts'));
    expect(new Headers(rpcRequests[1].init?.headers).get('authorization')).toBe(`Bearer ${refreshedToken}`);

    expect((await agent.post('/api/auth/logout').send({})).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    for (const { init } of requests.filter(({ url }) => url.includes('/auth/v1/'))) {
      expect(new Headers(init?.headers).get('apikey')).toBe(PUBLISHABLE_KEY);
    }
  });

  it('menjaga register dengan konfirmasi email tanpa membuat cookie sesi', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(`${url.origin}${url.pathname}`).toBe(`${PROJECT_URL}/auth/v1/signup`);
      expect(url.searchParams.get('redirect_to')).toContain('http://localhost:3000/login');
      expect(new Headers(init?.headers).get('apikey')).toBe(PUBLISHABLE_KEY);
      expect(JSON.parse(String(init?.body))).toMatchObject({
        email: 'baru@example.test',
        password: 'Belajar123!',
        data: { full_name: 'Siswa Baru' },
      });
      return jsonResponse({
        ...authUser(),
        email: 'baru@example.test',
        user_metadata: { full_name: 'Siswa Baru' },
      }, 200);
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await request(makeHttpApp()).post('/api/auth/register').send({
      fullName: 'Siswa Baru',
      email: 'baru@example.test',
      password: 'Belajar123!',
    });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body).toEqual({
      user: { id: USER_ID, email: 'baru@example.test', fullName: 'Siswa Baru' },
      requiresEmailConfirmation: true,
    });
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('mempertahankan fallback SUPABASE_ANON_KEY untuk auth dan RPC legacy', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        id: USER_ID,
        email: 'legacy@example.test',
        user_metadata: { full_name: 'Pengguna Legacy' },
      }))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);
    const services = createServices(loadConfig({
      NODE_ENV: 'test',
      DATA_DRIVER: 'supabase',
      SUPABASE_URL: PROJECT_URL,
      SUPABASE_ANON_KEY: LEGACY_KEY,
      ALLOW_DEMO_MODE: 'false',
      ALLOW_DEV_AUTH: 'false',
    }));

    await expect(services.auth.getUser('legacy-user-token')).resolves.toEqual({
      id: USER_ID,
      email: 'legacy@example.test',
      fullName: 'Pengguna Legacy',
    });
    await expect(services.createDataDriver('legacy-user-token').listTryouts()).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const authHeaders = new Headers((fetchMock.mock.calls[0] as [string, RequestInit])[1].headers);
    expect(authHeaders.get('apikey')).toBe(LEGACY_KEY);
    expect(authHeaders.get('authorization')).toBe('Bearer legacy-user-token');
    const rpcHeaders = new Headers((fetchMock.mock.calls[1] as [string, RequestInit])[1].headers);
    expect(rpcHeaders.get('apikey')).toBe(LEGACY_KEY);
    expect(rpcHeaders.get('authorization')).toBe('Bearer legacy-user-token');
  });
});
