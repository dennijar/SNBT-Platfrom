import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, FileQuestion, Play, Server, ShieldCheck } from 'lucide-react';
import type { StartAttemptResponse, TryoutSummary } from '../../shared/types';
import { TRACKS } from '../../shared/tracks';
import { Alert, Button, Card, LoadingPage, PageHeader } from '../components/Ui';
import { useTryout } from '../hooks/useTryout';
import { api } from '../lib/api';

interface FlowState {
  accessToken?: string;
  tryout?: TryoutSummary;
}

export function SubtestSelectionPage() {
  const { tryoutId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const flow = (location.state || {}) as FlowState;
  const { tryout, loading, error: loadError, reload } = useTryout(tryoutId);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!flow.accessToken && !loading) {
    return <Navigate to={`/tryout/${tryoutId}/verify`} replace state={{ tryout: flow.tryout }} />;
  }

  const start = async (subtestId: string) => {
    if (!tryoutId || !flow.accessToken) return;
    setStartingId(subtestId);
    setError(null);
    try {
      const result = await api.post<StartAttemptResponse>('/api/attempts', { tryoutId, subtestId, token: flow.accessToken });
      navigate(`/exam/${result.attemptId}`, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Attempt tidak dapat dimulai.');
    } finally {
      setStartingId(null);
    }
  };

  if (loading) return <LoadingPage label="Memuat subtes..." />;
  if (loadError || !tryout || !tryoutId) return <><Alert tone="error">{loadError || 'Try out tidak ditemukan.'}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></>;

  return (
    <div className="fade-in">
      <PageHeader title="Pilihan Subtes" description={`${tryout.title} · ${TRACKS[tryout.track].label} · acuan ${tryout.frameworkYear}`} actions={<Link to={`/tryout/${tryoutId}/verify`} className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Ganti token</Link>} />
      {error && <Alert tone="error" className="mb-5">{error}</Alert>}
      <Alert tone="info" className="mb-5">Jumlah soal dan timer berikut adalah paket latihan IdeaLearn. {tryout.officialTotalQuestions !== null ? `Struktur acuan terpisah: ${tryout.officialTotalQuestions} soal${tryout.officialDurationSeconds !== null ? ` / ${Math.round(tryout.officialDurationSeconds / 60)} menit` : ''}.` : 'Periksa dokumen tahun acuan untuk struktur resmi.'} Skor bukan nilai kelulusan.</Alert>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {tryout.subtests.map((subtest) => (
            <Card key={subtest.id} className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="rounded-xl bg-primary/10 p-3 text-primary"><FileQuestion className="h-7 w-7" /></div>
                <div><h2 className="font-bold dark:text-white">{subtest.name}</h2><div className="mt-2 flex flex-wrap gap-4 text-xs text-secondary"><span>{subtest.questionCount} soal paket</span><span className="flex items-center gap-1"><Clock className="h-4 w-4" />{Math.round(subtest.durationSeconds / 60)} menit paket</span><span>{subtest.scoringMode === 'weighted' ? `Bobot opsi 0–${subtest.pointsPerQuestion}` : `${subtest.pointsPerQuestion} poin per soal benar`}</span>{subtest.officialQuestionCount !== null && <span>Acuan: {subtest.officialQuestionCount} soal</span>}</div></div>
              </div>
              <Button onClick={() => void start(subtest.id)} loading={startingId === subtest.id} disabled={subtest.questionCount === 0 || startingId !== null}><Play className="h-4 w-4" /> Mulai Tes</Button>
            </Card>
          ))}
        </div>
        <div className="space-y-4">
          <Card className="p-5"><Server className="mb-3 h-6 w-6 text-primary" /><h2 className="font-bold dark:text-white">Timer Server</h2><p className="mt-2 text-sm leading-relaxed text-secondary">Waktu berakhir dihitung dari database. Mengubah jam browser tidak menambah durasi.</p></Card>
          <Card className="p-5"><ShieldCheck className="mb-3 h-6 w-6 text-primary" /><h2 className="font-bold dark:text-white">Jawaban Tersimpan</h2><p className="mt-2 text-sm leading-relaxed text-secondary">Pilihan dikirim ke API dan dapat dipulihkan saat halaman dimuat ulang. Pembahasan hanya tersedia setelah submit.</p></Card>
        </div>
      </div>
    </div>
  );
}
