import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, History, ListChecks, Trophy } from 'lucide-react';
import type { DashboardData } from '../../shared/types';
import { TRACKS, TRACK_IDS } from '../../shared/tracks';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<DashboardData>('/api/dashboard'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Dashboard tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  if (loading) return <LoadingPage label="Memuat dashboard..." />;
  if (error || !data) return <><Alert tone="error">{error || 'Data tidak tersedia.'}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></>;

  const recent = data.recent.slice().reverse();
  const points = recent.map((item, index) => ({
    x: recent.length === 1 ? 250 : 20 + index * 460 / (recent.length - 1),
    y: 160 - Math.max(0, Math.min(100, item.score)) * 1.4,
    score: item.score,
    title: item.subtestName,
  }));
  const firstName = user?.fullName.split(' ')[0] || 'Pelajar IdeaLearn';
  const learningProgress = data.learningTotal ? Math.round((data.learningCompleted / data.learningTotal) * 100) : 0;

  return (
    <div className="fade-in">
      <PageHeader title={`Halo, ${firstName}!`} description="Pantau checklist, pilih jalur CPNS/Kedinasan/SNBT, dan tentukan fokus belajar berikutnya." />
      <section className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#135bec_0%,#1e3a8a_100%)] p-6 text-white shadow-lg sm:p-8">
        <div className="relative z-10 max-w-2xl">
          <h2 className="text-2xl font-bold leading-tight sm:text-3xl">Belajar terarah untuk CPNS, Kedinasan, dan SNBT.</h2>
          <p className="mt-3 text-sm leading-relaxed text-blue-100 sm:text-base">IdeaLearn menggabungkan kurasi materi, checklist berprogres, dan tryout original dengan timer server. Hasil latihan tidak dijadikan janji kelulusan.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to="/learn" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 py-2 text-sm font-bold text-accent">Mulai Belajar <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/tryout" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/40 px-5 py-2 text-sm font-bold text-white hover:bg-white/10">Pilih Try Out</Link>
            <Link to="/history" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/40 px-5 py-2 text-sm font-bold text-white hover:bg-white/10">Lihat Riwayat</Link>
          </div>
        </div>
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-3" aria-label="Pilih jalur belajar">
        {TRACK_IDS.map((track) => <Card key={track} className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">{TRACKS[track].shortLabel}</p><h2 className="mt-2 font-bold dark:text-white">{TRACKS[track].label}</h2></div><BookOpen className="h-6 w-6 text-primary" /></div><p className="mt-2 min-h-16 text-sm leading-relaxed text-secondary">{TRACKS[track].description}</p><div className="mt-4 flex items-center justify-between gap-3 text-xs text-secondary"><span>{data.trackAttemptCounts[track]} attempt selesai</span><Link to={`/learn?track=${track}`} className="font-bold text-primary hover:underline">Daftar belajar →</Link></div><Link to={`/tryout?track=${track}`} className="mt-3 inline-flex text-sm font-bold text-primary hover:underline">Lihat tryout {TRACKS[track].shortLabel} →</Link></Card>)}
      </section>

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-4" aria-label="Ringkasan progres">
        <Card className="p-5"><p className="text-sm text-secondary">Total Attempt</p><p className="mt-2 text-3xl font-bold text-primary">{data.totalAttempts}</p></Card>
        <Card className="p-5"><p className="text-sm text-secondary">Rata-rata Persentase Latihan</p><p className="mt-2 text-3xl font-bold text-primary">{data.averageScore === null ? '—' : `${data.averageScore}%`}</p></Card>
        <Card className="p-5"><p className="text-sm text-secondary">Skor Latihan Terbaik</p><p className="mt-2 text-3xl font-bold text-primary">{data.bestScore === null ? '—' : `${data.bestScore}%`}</p></Card>
        <Card className="p-5"><p className="text-sm text-secondary">Checklist Belajar</p><p className="mt-2 text-3xl font-bold text-green-700 dark:text-green-300">{data.learningCompleted}/{data.learningTotal}</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={0} aria-valuemax={data.learningTotal} aria-valuenow={data.learningCompleted} aria-label="Progres checklist dashboard"><div className="h-full bg-green-600" style={{ width: `${learningProgress}%` }} /></div><Link to="/learn" className="mt-3 inline-flex text-xs font-bold text-primary hover:underline">Lanjutkan checklist →</Link></Card>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center gap-3"><BarChart3 className="h-5 w-5 text-primary" /><div><h2 className="font-bold dark:text-white">Tren Skor Latihan</h2><p className="text-xs text-secondary">Persentase paket; bobot antarjalur bisa berbeda · maksimal lima attempt terakhir</p></div></div>
          {points.length ? (
            <div className="mt-5">
              <svg viewBox="0 0 500 180" className="h-56 w-full" role="img" aria-label="Grafik skor attempt terakhir">
                <line x1="20" y1="160" x2="480" y2="160" stroke="#94a3b8" strokeOpacity="0.35" strokeWidth="2" />
                <line x1="20" y1="86" x2="480" y2="86" stroke="#94a3b8" strokeOpacity="0.2" strokeDasharray="5 5" />
                {points.length > 1 && <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#135bec" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
                {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="7" fill="#4f46e5" stroke="white" strokeWidth="3"><title>{`${point.title}: ${point.score}%`}</title></circle>)}
              </svg>
              <div className="flex justify-between text-center text-xs text-secondary">{recent.map((item, index) => <span key={item.attemptId} className="flex-1">Sesi {index + 1}</span>)}</div>
            </div>
          ) : <div className="mt-5"><EmptyState icon={<BarChart3 className="h-10 w-10" />} title="Belum ada skor" description="Selesaikan attempt pertama untuk melihat grafik progres." /></div>}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3"><Trophy className="h-5 w-5 text-primary" /><h2 className="font-bold dark:text-white">Attempt Terakhir</h2></div>
          {data.recent.length ? <div className="mt-4 space-y-3">{data.recent.map((item) => <Link key={item.attemptId} to={`/result/${item.attemptId}`} className="block rounded-xl border border-slate-200 p-4 transition-colors hover:border-primary dark:border-slate-800"><div className="flex justify-between gap-3"><p className="text-sm font-bold dark:text-white">{item.subtestName}</p><span className="font-bold text-primary">{item.score}%</span></div><p className="mt-1 text-xs text-secondary">{TRACKS[item.track].shortLabel} · {item.rawScore}/{item.maxScore} poin · {formatDate(item.submittedAt)}</p></Link>)}</div> : <p className="mt-4 text-sm leading-relaxed text-secondary">Belum ada attempt yang dikumpulkan.</p>}
          <Link to="/tryout" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"><ListChecks className="h-4 w-4" /> Pilih latihan</Link>
          <Link to="/history" className="ml-4 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"><History className="h-4 w-4" /> Riwayat</Link>
        </Card>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-secondary">Persentase dihitung dari poin mentah/maksimum paket latihan. Tidak setara dengan skor resmi CAT BKN, UTBK/SNBT, atau IRT; jangan membandingkannya sebagai passing grade atau prediksi kelulusan.</p>
    </div>
  );
}
