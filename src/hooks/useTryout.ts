import { useCallback, useEffect, useState } from 'react';
import type { TryoutSummary } from '../../shared/types';
import { api } from '../lib/api';

export function useTryout(tryoutId: string | undefined) {
  const [tryout, setTryout] = useState<TryoutSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!tryoutId) {
      setError('Try out tidak ditemukan.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await api.get<TryoutSummary[]>('/api/tryouts');
      const selected = items.find((item) => item.id === tryoutId) ?? null;
      setTryout(selected);
      if (!selected) setError('Try out tidak ditemukan atau belum dipublikasikan.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Try out tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [tryoutId]);

  useEffect(() => { void reload(); }, [reload]);
  return { tryout, loading, error, reload };
}
