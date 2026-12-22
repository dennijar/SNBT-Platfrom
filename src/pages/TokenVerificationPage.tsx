import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { TRACKS } from '../../shared/tracks';
import { Alert, Button, Card, LoadingPage, PageHeader } from '../components/Ui';
import { useTryout } from '../hooks/useTryout';
import { api } from '../lib/api';

export function TokenVerificationPage() {
  const { tryoutId } = useParams();
  const { tryout, loading, error: loadError, reload } = useTryout(tryoutId);
  const [token, setToken] = useState('');
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!tryoutId || !tryout) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/api/tokens/verify', { tryoutId, token });
      navigate(`/tryout/${tryoutId}/subtests`, { state: { accessToken: token, tryout } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Token tidak dapat diverifikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingPage label="Memuat try out..." />;
  if (loadError || !tryout || !tryoutId) return <><Alert tone="error">{loadError || 'Try out tidak ditemukan.'}</Alert><Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button></>;

  return (
    <div className="mx-auto max-w-2xl fade-in">
      <PageHeader title="Verifikasi Akses" description={`${tryout.title} · ${TRACKS[tryout.track].label} · ${tryout.frameworkYear}`} />
      <Alert tone="info" className="mb-5">Paket ini berisi {tryout.subtests.reduce((sum, subtest) => sum + subtest.questionCount, 0)} soal original untuk latihan singkat. Bukan naskah resmi dan bukan simulasi penuh.</Alert>
      <Card className="p-6 sm:p-8">
        <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><KeyRound className="h-8 w-8" /></div>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && <Alert tone="error">{error}</Alert>}
          <div>
            <label htmlFor="access-token" className="mb-2 block text-sm font-semibold dark:text-slate-200">Token akses</label>
            <input id="access-token" value={token} onChange={(event) => { setToken(event.target.value); setError(null); }} required minLength={8} maxLength={128} pattern="[A-Za-z0-9-]+" autoComplete="off" spellCheck={false} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono font-semibold uppercase tracking-wider dark:border-slate-700 dark:bg-slate-800 dark:text-white" placeholder="IDEALEARN-XXXX-XXXX" />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
            <input type="checkbox" checked={ready} onChange={(event) => setReady(event.target.checked)} className="mt-1 h-5 w-5" />
            <span><span className="block text-sm font-bold dark:text-white">Saya siap memulai</span><span className="mt-1 block text-xs leading-relaxed text-slate-600 dark:text-slate-300">Timer berjalan sesuai waktu server dan jawaban tersimpan ke akun saya.</span></span>
          </label>
          <Alert tone="info"><span className="flex gap-2"><ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0" /><span>Jangan membagikan token. Kuota dan masa berlaku diperiksa server setiap kali attempt dibuat.</span></span></Alert>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Link to="/tryout" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"><ArrowLeft className="h-4 w-4" /> Kembali</Link>
            <Button type="submit" loading={submitting} disabled={!ready || token.trim().length < 8}>Lanjut ke Subtes</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
