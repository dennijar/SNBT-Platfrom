import { config } from './config';
import type { AppConfig } from './config';
import { MemoryAuthDriver } from './drivers/memory-auth';
import { MemoryDataDriver } from './drivers/memory-data';
import { SupabaseAuthDriver } from './drivers/supabase-auth';
import { createSupabaseDataDriver } from './drivers/supabase-data';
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
  const anonKey = settings.SUPABASE_ANON_KEY!;
  const auth = new SupabaseAuthDriver({ url, anonKey, clientUrl: settings.CLIENT_URL });
  return {
    driverName: 'supabase',
    auth,
    createDataDriver: (accessToken) => createSupabaseDataDriver(url, anonKey, accessToken),
  };
}
