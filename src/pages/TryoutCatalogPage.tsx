import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, ExternalLink, ListChecks } from 'lucide-react';
import type { TryoutSummary } from '../../shared/types';
import { isTrackId, TRACKS, TRACK_IDS } from '../../shared/tracks';
import type { TrackId } from '../../shared/tracks';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';

const gradients: Record<TrackId, string> = {
  cpns: 'from-blue-600 to-indigo-700',
  kedinasan: 'from-emerald-600 to-teal-700',
  snbt: 'from-violet-600 to-purple-700',
};

export function TryoutCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const trackParam = searchParams.get('track');
  const selectedTrack: TrackId | 'all' = isTrackId(trackParam) ? trackParam : 'all';
  const selectedYear = searchParams.get('year') ?? 'all';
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

  const years = useMemo(() => [...new Set(items.map((item) => item.frameworkYear))].sort((a, b) => b - a), [items]);
  const filtered = useMemo(() => items.filter((item) => (
    (selectedTrack === 'all' || item.track === selectedTrack)
    && (selectedYear === 'all' || String(item.frameworkYear) === selectedYear)
  )), [items, selectedTrack, selectedYear]);

  const changeTrack = (value: string) => {
    setSearchParams(value === 'all' ? {} : { track: value });
  };
  const changeYear = (value: string) => {
    const next: Record<string, string> = {};
    if (selectedTrack !== 'all') next.track = selectedTrack;
    if (value !== 'all') next.year = value;
    setSearchParams(next);
  };

  if (loading) return <LoadingPage label="Memuat katalog..." />;
  if (error) return <><Alert tone="error">{error}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></>;

  return (
    <div className="fade-in">
      <PageHeader title="Katalog Try Out" description="Pilih jalur dan tahun, verifikasi token, lalu kerjakan paket latihan singkat. Jumlah soal dan timer di bawah adalah ketentuan paket IdeaLearn, bukan durasi ujian resmi." />
      <Alert tone="info" className="mb-6">Setiap kartu menampilkan sumber soal dan acuan terpisah. Skor yang dihasilkan adalah poin latihan dan persentasenya—bukan skor resmi CAT, UTBK/IRT, atau prediksi kelulusan.</Alert>

      <Card className="mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:max-w-2xl">
        <div><label htmlFor="tryout-track" className="mb-2 block text-sm font-bold dark:text-white">Filter jalur tryout</label><select id="tryout-track" value={selectedTrack} onChange={(event) => changeTrack(event.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="all">Semua jalur</option>{TRACK_IDS.map((track) => <option key={track} value={track}>{TRACKS[track].label}</option>)}</select></div>
        <div><label htmlFor="tryout-year" className="mb-2 block text-sm font-bold dark:text-white">Filter tahun acuan</label><select id="tryout-year" value={selectedYear} onChange={(event) => changeYear(event.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="all">Semua tahun</option>{years.map((year) => <option key={year} value={year}>{year}</option>)}</select></div>
      </Card>

      {filtered.length === 0 ? <EmptyState icon={<BookOpen className="h-12 w-12" />} title="Try out tidak ditemukan" description="Ubah filter jalur atau tahun untuk melihat paket lain." action={<Button variant="secondary" onClick={() => setSearchParams({})}>Reset Filter</Button>} /> : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tryout) => {
            const questionCount = tryout.subtests.reduce((sum, subtest) => sum + subtest.questionCount, 0);
            const minutes = Math.round(tryout.subtests.reduce((sum, subtest) => sum + subtest.durationSeconds, 0) / 60);
            return (
              <Card key={tryout.id} className="flex flex-col overflow-hidden transition-colors hover:border-primary">
                <div className={`h-28 bg-gradient-to-br ${gradients[tryout.track]} p-5 text-white`} aria-hidden="true"><p className="text-xs font-bold uppercase tracking-widest text-white/80">{TRACKS[tryout.track].shortLabel}</p><p className="mt-2 text-2xl font-bold">{tryout.frameworkYear}</p></div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary">{TRACKS[tryout.track].label}</span><span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{tryout.sourceType === 'original' ? 'Soal original' : tryout.licenseUrl ? 'Eksternal berlisensi' : 'Soal eksternal'}</span></div>
                  <h2 className="mt-4 text-lg font-bold dark:text-white">{tryout.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-secondary">{tryout.description}</p>
                  <div className="mb-4 mt-4 flex flex-wrap gap-4 text-xs text-secondary"><span className="flex items-center gap-1"><ListChecks className="h-4 w-4" />{questionCount} soal paket</span><span className="flex items-center gap-1"><Clock className="h-4 w-4" />{minutes} menit paket</span><span>{tryout.subtests.length} subtes</span></div>
                  {tryout.officialTotalQuestions !== null && <p className="mb-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-secondary dark:bg-slate-800/60"><strong className="text-slate-700 dark:text-slate-200">Struktur acuan {tryout.frameworkYear}:</strong> {tryout.officialTotalQuestions} soal{tryout.officialDurationSeconds !== null ? ` / ${Math.round(tryout.officialDurationSeconds / 60)} menit` : ''}. Tidak sama dengan paket singkat ini.</p>}
                  <div className="mb-4 space-y-2">{tryout.subtests.map((subtest) => <div key={subtest.id} className="flex items-center justify-between gap-2 text-xs"><span className="text-secondary">{subtest.name}</span><span className="font-bold text-slate-600 dark:text-slate-300">{subtest.scoringMode === 'weighted' ? `Bobot 0–${subtest.pointsPerQuestion}` : `${subtest.pointsPerQuestion} poin/soal`}</span></div>)}</div>
                  <div className="mt-auto rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-secondary dark:bg-slate-800/60">
                    <p><strong className="text-slate-700 dark:text-slate-200">Sumber soal:</strong> {tryout.sourceUrl ? <a href={tryout.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">{tryout.sourceName}</a> : tryout.sourceName}</p>
                    <p className="mt-1">{tryout.licenseNote}</p>
                    {tryout.licenseUrl && <a href={tryout.licenseUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-bold text-primary hover:underline">Baca lisensi<ExternalLink className="h-3 w-3" /></a>}
                  </div>
                  {tryout.referenceUrl && <a href={tryout.referenceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">Acuan: {tryout.referenceName}<ExternalLink className="h-3 w-3" /></a>}
                  <Link to={`/tryout/${tryout.id}/verify`} state={{ tryout }} className="mt-5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-blue-700">Verifikasi & Kerjakan <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
