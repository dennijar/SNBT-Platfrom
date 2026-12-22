import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import type { AttemptSummary, Paginated } from '../../shared/types';
import { TRACKS } from '../../shared/tracks';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';

export function HistoryPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<AttemptSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<Paginated<AttemptSummary>>(`/api/attempts?page=${page}&pageSize=10`));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Riwayat tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { void reload(); }, [reload]);

  return (
    <div className="fade-in">
      <PageHeader title="Riwayat Try Out" description="Hasil tersinkronisasi ke akun dan diambil dari server dengan pagination. Poin mentah/maksimum dan persentase adalah nilai paket latihan, bukan skor resmi." actions={<Link to="/tryout" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Try Out Baru</Link>} />
      {loading ? <LoadingPage label="Memuat riwayat..." /> : error || !data ? <><Alert tone="error">{error || 'Data tidak tersedia.'}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></> : data.items.length === 0 ? <EmptyState icon={<History className="h-12 w-12" />} title="Belum ada riwayat" description="Attempt yang sudah dikumpulkan akan muncul di halaman ini." action={<Link to="/tryout" className="inline-flex rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white">Mulai Try Out</Link>} /> : (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse">
              <caption className="sr-only">Daftar attempt yang telah dikumpulkan</caption>
              <thead className="bg-slate-50 dark:bg-slate-800"><tr>{['Jalur', 'Subtes', 'Try Out', 'Tanggal', 'Benar/Nilai Penuh', 'Poin', 'Skor Latihan', 'Aksi'].map((heading) => <th key={heading} scope="col" className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">{data.items.map((item) => <tr key={item.attemptId} className="hover:bg-slate-50 dark:hover:bg-slate-800/50"><td className="px-5 py-4 text-xs font-bold text-primary">{TRACKS[item.track].shortLabel}<span className="mt-1 block font-normal text-secondary">{item.frameworkYear}</span></td><td className="px-5 py-4 text-sm font-bold dark:text-white">{item.subtestName}</td><td className="px-5 py-4 text-sm text-secondary">{item.tryoutTitle}</td><td className="px-5 py-4 text-sm text-secondary">{formatDate(item.submittedAt)}</td><td className="px-5 py-4 text-sm dark:text-slate-200">{item.correctCount}/{item.totalQuestions}</td><td className="px-5 py-4 text-sm font-bold dark:text-slate-200">{item.rawScore}/{item.maxScore}</td><td className="px-5 py-4"><span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">{item.score}%</span></td><td className="px-5 py-4"><Link to={`/result/${item.attemptId}`} className="text-sm font-bold text-primary hover:underline">Lihat Pembahasan →</Link></td></tr>)}</tbody>
            </table>
          </Card>
          <div className="mt-5 flex flex-col items-center justify-between gap-3 sm:flex-row"><p className="text-sm text-secondary">{data.total} attempt • Halaman {data.page} dari {Math.max(1, data.totalPages)}</p><div className="flex gap-2"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="h-4 w-4" /> Sebelumnya</Button><Button variant="secondary" disabled={data.totalPages === 0 || page >= data.totalPages} onClick={() => setPage((value) => value + 1)}>Berikutnya <ChevronRight className="h-4 w-4" /></Button></div></div>
        </>
      )}
    </div>
  );
}
