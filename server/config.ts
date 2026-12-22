import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  DATA_DRIVER: z.enum(['memory', 'supabase']).optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(20).optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20).regex(/^sb_publishable_/, 'SUPABASE_PUBLISHABLE_KEY harus memakai format sb_publishable_.').optional(),
  SUPABASE_JWKS: z.string().optional(),
  SUPABASE_JWKS_URL: z.string().url().optional(),
  CLIENT_URL: z.string().url().default('http://localhost:3000'),
  ALLOW_DEMO_MODE: z.enum(['true', 'false']).default('false'),
  ALLOW_DEV_AUTH: z.enum(['true', 'false']).default('false'),
  DEV_USER_EMAIL: z.string().email().default('siswa@example.test'),
  DEV_USER_PASSWORD: z.string().min(10).default('Belajar123!'),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  COOKIE_SAME_SITE: z.enum(['lax', 'none']).optional(),
  SENTRY_DSN: z.string().optional(),
});

export function loadConfig(source: NodeJS.ProcessEnv = process.env) {
  const parsed = envSchema.parse(source);
  const dataDriver = parsed.DATA_DRIVER ?? (parsed.NODE_ENV === 'production' ? 'supabase' : 'memory');
  const cookieSecure = parsed.COOKIE_SECURE === undefined
    ? parsed.NODE_ENV === 'production'
    : parsed.COOKIE_SECURE === 'true';
  const cookieSameSite = parsed.COOKIE_SAME_SITE ?? 'lax';

  if (cookieSameSite === 'none' && !cookieSecure) {
    throw new Error('COOKIE_SAME_SITE=none wajib memakai COOKIE_SECURE=true.');
  }
  if (parsed.NODE_ENV === 'production' && !cookieSecure) {
    throw new Error('Cookie production wajib Secure.');
  }
  if (parsed.NODE_ENV === 'production' && cookieSameSite !== 'lax') {
    throw new Error('COOKIE_SAME_SITE=none hanya diizinkan di luar production.');
  }
  if (parsed.ALLOW_DEMO_MODE === 'true') {
    throw new Error('ALLOW_DEMO_MODE=true tidak didukung. Demo bypass telah dihapus; gunakan false.');
  }
  if (parsed.NODE_ENV === 'production' && dataDriver !== 'supabase') {
    throw new Error('Production wajib memakai DATA_DRIVER=supabase.');
  }
  if (parsed.NODE_ENV === 'production' && parsed.ALLOW_DEV_AUTH === 'true') {
    throw new Error('ALLOW_DEV_AUTH harus false pada production.');
  }
  const supabaseApiKey = parsed.SUPABASE_PUBLISHABLE_KEY ?? parsed.SUPABASE_ANON_KEY;
  if (dataDriver === 'supabase' && (!parsed.SUPABASE_URL || !supabaseApiKey)) {
    throw new Error('SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY (atau SUPABASE_ANON_KEY legacy) wajib diisi untuk driver Supabase.');
  }

  return {
    ...parsed,
    DATA_DRIVER: dataDriver,
    ALLOW_DEMO_MODE: false,
    ALLOW_DEV_AUTH: parsed.ALLOW_DEV_AUTH === 'true',
    COOKIE_SECURE: cookieSecure,
    COOKIE_SAME_SITE: cookieSameSite,
    SENTRY_DSN: parsed.SENTRY_DSN || undefined,
  };
}

export type AppConfig = ReturnType<typeof loadConfig>;
export const config = loadConfig();
