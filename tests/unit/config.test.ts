import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../server/config';
import { resolveRateLimits } from '../../server/rate-limit';

const supabaseEnv = {
  NODE_ENV: 'production',
  DATA_DRIVER: 'supabase',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: '12345678901234567890',
  ALLOW_DEMO_MODE: 'false',
  ALLOW_DEV_AUTH: 'false',
} satisfies NodeJS.ProcessEnv;

const publishableEnv = {
  NODE_ENV: 'production',
  DATA_DRIVER: 'supabase',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key_123456',
  SUPABASE_JWKS_URL: 'https://example.supabase.co/auth/v1/.well-known/jwks.json',
  ALLOW_DEMO_MODE: 'false',
  ALLOW_DEV_AUTH: 'false',
} satisfies NodeJS.ProcessEnv;

describe('loadConfig', () => {
  it('mengunci demo mode false secara default', () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    expect(config.ALLOW_DEMO_MODE).toBe(false);
    expect(config.ALLOW_DEV_AUTH).toBe(false);
    expect(config.DATA_DRIVER).toBe('memory');
  });

  it('menolak demo bypass walaupun pada development', () => {
    expect(() => loadConfig({ NODE_ENV: 'development', ALLOW_DEMO_MODE: 'true' }))
      .toThrow(/ALLOW_DEMO_MODE=true tidak didukung/);
  });

  it('melarang memory driver dan dev auth pada production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', DATA_DRIVER: 'memory' }))
      .toThrow(/Production wajib memakai DATA_DRIVER=supabase/);
    expect(() => loadConfig({ ...supabaseEnv, ALLOW_DEV_AUTH: 'true' }))
      .toThrow(/ALLOW_DEV_AUTH harus false/);
  });

  it('melonggarkan limiter hanya di development tanpa mengubah batas production', () => {
    expect(resolveRateLimits(loadConfig({ NODE_ENV: 'development' }))).toEqual({
      auth: 100,
      session: 300,
      attempt: 200,
    });
    expect(resolveRateLimits(loadConfig(supabaseEnv))).toEqual({
      auth: 20,
      session: 60,
      attempt: 40,
    });
  });

  it('mengizinkan cookie iframe yang secure hanya di luar production', () => {
    const preview = loadConfig({
      NODE_ENV: 'development',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'none',
    });
    expect(preview.COOKIE_SECURE).toBe(true);
    expect(preview.COOKIE_SAME_SITE).toBe('none');
    expect(() => loadConfig({ NODE_ENV: 'development', COOKIE_SAME_SITE: 'none' })).toThrow(/COOKIE_SECURE=true/);
    expect(() => loadConfig({ ...supabaseEnv, COOKIE_SAME_SITE: 'none' })).toThrow(/production/);
    expect(() => loadConfig({ ...supabaseEnv, COOKIE_SECURE: 'false' })).toThrow(/Secure/);
  });

  it('mewajibkan kredensial Supabase dan cookie secure pada production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', DATA_DRIVER: 'supabase' }))
      .toThrow(/SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY/);
    const config = loadConfig(supabaseEnv);
    expect(config.DATA_DRIVER).toBe('supabase');
    expect(config.COOKIE_SECURE).toBe(true);
    expect(config.ALLOW_DEMO_MODE).toBe(false);
  });

  it('menerima publishable key dan JWKS serta menolak format key yang keliru', () => {
    const config = loadConfig(publishableEnv);
    expect(config.SUPABASE_PUBLISHABLE_KEY).toBe(publishableEnv.SUPABASE_PUBLISHABLE_KEY);
    expect(config.SUPABASE_JWKS_URL).toBe(publishableEnv.SUPABASE_JWKS_URL);
    expect(() => loadConfig({ ...publishableEnv, SUPABASE_PUBLISHABLE_KEY: 'legacy-key-1234567890' }))
      .toThrow(/format sb_publishable_/);
  });
});
