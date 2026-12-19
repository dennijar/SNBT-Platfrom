import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, ListChecks } from 'lucide-react';
import type { TryoutSummary } from '../../shared/types';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';

const gradients = ['from-blue-600 to-indigo-700', 'from-emerald-600 to-teal-700', 'from-violet-600 to-purple-700'];

export function TryoutCatalogPage() {
  const [items, setItems] = useState<TryoutSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api.get<TryoutSummary[]>('/api/tryouts'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Katalog tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  if (loading) return <LoadingPage label="Memuat katalog..." />;
  if (error) return <><Alert tone="error">{error}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></>;

  return (
    <div className="fade-in">
      <PageHeader title="Katalog Try Out" description="Pilih paket, verifikasi token, lalu mulai subtes. Soal dan kunci diambil dari database melalui API." />
      {items.length === 0 ? <EmptyState icon={<BookOpen className="h-12 w-12" />} title="Belum ada try out" description="Belum ada paket yang dipublikasikan. Silakan kembali lagi nanti." /> : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {items.map((tryout, index) => {
            const questionCount = tryout.subtests.reduce((sum, subtest) => sum + subtest.questionCount, 0);
            const minutes = Math.round(tryout.subtests.reduce((sum, subtest) => sum + subtest.durationSeconds, 0) / 60);
            return (
              <Card key={tryout.id} className="overflow-hidden transition-colors hover:border-primary">
                <div className={`h-32 bg-gradient-to-br ${gradients[index % gradients.length]}`} aria-hidden="true" />
                <div className="p-5">
                  <h2 className="text-lg font-bold dark:text-white">{tryout.title}</h2>
                  <p className="mt-2 min-h-20 text-sm leading-relaxed text-secondary">{tryout.description}</p>
                  <div className="mb-5 flex flex-wrap gap-4 text-xs text-secondary"><span className="flex items-center gap-1"><ListChecks className="h-4 w-4" />{questionCount} soal</span><span className="flex items-center gap-1"><Clock className="h-4 w-4" />{minutes} menit total</span><span>{tryout.subtests.length} subtes</span></div>
                  <Link to={`/tryout/${tryout.id}/verify`} state={{ tryout }} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Verifikasi & Kerjakan <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
