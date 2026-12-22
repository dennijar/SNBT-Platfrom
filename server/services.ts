import { config } from './config';
import type { AppConfig } from './config';
import { MemoryAuthDriver } from './drivers/memory-auth';
import { MemoryDataDriver } from './drivers/memory-data';
import { SupabaseAuthDriver } from './drivers/supabase-auth';
import { SupabaseDataDriver, createSupabaseDataDriver } from './drivers/supabase-data';
import { SupabaseServerAdapter } from './supabase-server';
import type { Services } from './drivers/types';

export function createServices(settings: AppConfig = config): Services {
  if (settings.DATA_DRIVER === 'memory') {
    const auth = new MemoryAuthDriver(
      settings.DEV_USER_EMAIL,
      settings.DEV_USER_PASSWORD,
      'Siswa Development',
    );
    const data = new MemoryDataDriver();
    return { driverName: 'memory', auth, createDataDriver: () => data };
  }

  const url = settings.SUPABASE_URL!;
  const apiKey = settings.SUPABASE_PUBLISHABLE_KEY ?? settings.SUPABASE_ANON_KEY!;
  const server = settings.SUPABASE_PUBLISHABLE_KEY
    ? new SupabaseServerAdapter({
      url,
      publishableKey: settings.SUPABASE_PUBLISHABLE_KEY,
      jwks: settings.SUPABASE_JWKS,
      jwksUrl: settings.SUPABASE_JWKS_URL,
    })
    : undefined;
  const auth = new SupabaseAuthDriver({ url, apiKey, clientUrl: settings.CLIENT_URL, server });
  return {
    driverName: 'supabase',
    auth,
    createDataDriver: (accessToken) => server
      ? new SupabaseDataDriver(server.createClient(accessToken))
      : createSupabaseDataDriver(url, apiKey, accessToken),
  };
}
