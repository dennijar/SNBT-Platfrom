import { createContextClient, verifyCredentials } from '@supabase/server/core';
import type { SupabaseEnv, UserClaims } from '@supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseServerSettings {
  url: string;
  publishableKey: string;
  jwks?: string;
  jwksUrl?: string;
}

type JwksSource = NonNullable<SupabaseEnv['jwks']>;

function isLoopbackHost(hostname: string) {
  return hostname === 'localhost'
    || hostname.endsWith('.localhost')
    || hostname === '[::1]'
    || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname);
}

function parseJwksUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('SUPABASE_JWKS_URL harus berupa URL yang valid.');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopbackHost(url.hostname))) {
    throw new Error('SUPABASE_JWKS_URL wajib HTTPS; HTTP hanya diizinkan untuk host loopback.');
  }
  return url;
}

function parseInlineJwks(raw: string): JwksSource {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('SUPABASE_JWKS harus berisi JSON JWKS yang valid.');
  }
  if (Array.isArray(parsed)) return { keys: parsed } as JwksSource;
  if (typeof parsed === 'object' && parsed !== null && 'keys' in parsed && Array.isArray(parsed.keys)) {
    return parsed as JwksSource;
  }
  throw new Error('SUPABASE_JWKS harus berupa array JWK atau objek dengan properti keys.');
}

function deriveJwksUrl(rawProjectUrl: string): URL {
  const url = new URL(rawProjectUrl);
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`;
  url.search = '';
  url.hash = '';
  return parseJwksUrl(url.href);
}

function deriveIssuer(rawProjectUrl: string) {
  const url = new URL(rawProjectUrl);
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}/auth/v1`;
}

/**
 * Adapter Express untuk primitive @supabase/server. Secret key sengaja tidak
 * dibaca: seluruh client data tetap memakai JWT pengguna agar RPC/RLS berlaku.
 */
export class SupabaseServerAdapter {
  private readonly env: SupabaseEnv;
  private readonly issuer: string;

  constructor(settings: SupabaseServerSettings) {
    const jwks = settings.jwks?.trim()
      ? parseInlineJwks(settings.jwks)
      : settings.jwksUrl?.trim()
        ? parseJwksUrl(settings.jwksUrl)
        : deriveJwksUrl(settings.url);
    this.env = {
      url: settings.url,
      publishableKeys: { default: settings.publishableKey },
      secretKeys: {},
      jwks,
    };
    this.issuer = deriveIssuer(settings.url);
  }

  async verifyUser(accessToken: string): Promise<UserClaims> {
    const { data, error } = await verifyCredentials(
      { token: accessToken, apikey: null },
      {
        auth: 'user',
        audience: 'authenticated',
        issuer: this.issuer,
        env: this.env,
      },
    );
    if (error) throw error;
    if (!data.userClaims) throw new Error('Verifikasi Supabase tidak menghasilkan identitas pengguna.');
    return data.userClaims;
  }

  createClient(accessToken: string): SupabaseClient {
    return createContextClient({
      auth: { token: accessToken },
      env: this.env,
    });
  }
}
