import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Clock, LogOut, Save, Send } from 'lucide-react';
import type { AttemptQuestions } from '../../shared/types';
import { TRACKS } from '../../shared/tracks';
import { ThemeToggle } from '../components/ThemeToggle';
import { Alert, Button, LoadingPage } from '../components/Ui';
import { ApiError, api } from '../lib/api';
import { cn, formatTime } from '../lib/utils';

export function ExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const [payload, setPayload] = useState<AttemptQuestions | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [failedQuestionIds, setFailedQuestionIds] = useState<Set<string>>(new Set());
  const endTimeRef = useRef(0);
  const submittedRef = useRef(false);
  const submittingRef = useRef(false);
  const saveChainsRef = useRef<Map<string, Promise<void>>>(new Map());
  const failedSavesRef = useRef<Set<string>>(new Set());

  const refreshSaveStatus = () => {
    if (failedSavesRef.current.size > 0) setSaveState('error');
    else if (saveChainsRef.current.size > 0) setSaveState('saving');
    else setSaveState('saved');
  };

  const submit = useCallback(async () => {
    if (!attemptId || submittedRef.current || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      // Hanya promise terbaru per soal yang perlu ditunggu. Promise yang lebih lama
      // untuk soal yang sama sudah menjadi bagian dari antrean promise terbaru.
      const pending = [...saveChainsRef.current.values()];
      const settled = await Promise.allSettled(pending);
      if (settled.some((result) => result.status === 'rejected') || failedSavesRef.current.size > 0) {
        throw new Error('Beberapa jawaban belum tersimpan. Buka soal yang ditandai dan pilih jawaban untuk mengirim ulang sebelum mengumpulkan.');
      }
      await api.post(`/api/attempts/${attemptId}/submit`, {});
      submittedRef.current = true;
      navigate(`/result/${attemptId}`, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Jawaban tidak dapat dikumpulkan.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [attemptId, navigate]);

  const load = useCallback(async () => {
    if (!attemptId) return;
    setLoading(true);
    setError(null);
    setSaveError(null);
    setPayload(null);
    setAnswers({});
    setCurrentIndex(0);
    setFailedQuestionIds(new Set());
    failedSavesRef.current.clear();
    saveChainsRef.current.clear();
    submittedRef.current = false;
    try {
      const data = await api.get<AttemptQuestions>(`/api/attempts/${attemptId}/questions`);
      setPayload(data);
      setAnswers(data.answers);
      const serverTime = new Date(data.serverTime).getTime();
      const endsAt = new Date(data.endsAt).getTime();
      endTimeRef.current = Date.now() + (endsAt - serverTime);
      setRemaining(Math.max(0, Math.ceil((endsAt - serverTime) / 1000)));
    } catch (caught) {
      if (caught instanceof ApiError && ['ATTEMPT_EXPIRED', 'ATTEMPT_ALREADY_SUBMITTED'].includes(caught.code)) {
        await submit();
      } else {
        setError(caught instanceof Error ? caught.message : 'Soal tidak dapat dimuat.');
      }
    } finally {
      setLoading(false);
    }
  }, [attemptId, submit]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!payload) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000)));
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [payload]);

  useEffect(() => {
    if (payload && remaining === 0 && !submittedRef.current) void submit();
  }, [payload, remaining, submit]);

  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (payload && !submittedRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [payload]);

  if (loading) return <LoadingPage label="Mengambil soal dari server..." />;
  if (!payload) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <Alert tone="error">{error || 'Soal tidak tersedia.'}</Alert>
        <div className="mt-4 flex gap-3"><Button onClick={() => void load()}>Coba Lagi</Button><Button variant="secondary" onClick={() => navigate('/tryout')}>Kembali</Button></div>
      </main>
    );
  }

  const question = payload.questions[currentIndex];
  if (!question) return <main className="p-8"><Alert tone="error">Soal tidak ditemukan.</Alert></main>;
  const answeredCount = Object.keys(answers).length;
  const progress = payload.questions.length ? answeredCount / payload.questions.length * 100 : 0;
  const failedNumbers = payload.questions.flatMap((item, index) => failedQuestionIds.has(item.id) ? [index + 1] : []);

  const selectAnswer = (optionIndex: number) => {
    if (!attemptId || submittingRef.current || submittedRef.current) return;
    const questionId = question.id;
    const previous = saveChainsRef.current.get(questionId);
    failedSavesRef.current.delete(questionId);
    setFailedQuestionIds(new Set(failedSavesRef.current));
    setAnswers((previousAnswers) => ({ ...previousAnswers, [questionId]: optionIndex }));
    if (failedSavesRef.current.size === 0) setSaveError(null);

    // Menangkap kegagalan promise sebelumnya hanya untuk melanjutkan antrean.
    // Promise terbaru tetap reject jika request-nya sendiri gagal, sehingga submit
    // tidak akan menghitung jawaban yang belum dikonfirmasi server.
    const request = (previous ? previous.catch(() => undefined) : Promise.resolve())
      .then(() => api.put<void>(`/api/attempts/${attemptId}/answers/${questionId}`, { selectedOption: optionIndex }));
    saveChainsRef.current.set(questionId, request);
    refreshSaveStatus();

    void request.then(
      () => {
        if (saveChainsRef.current.get(questionId) !== request) return;
        saveChainsRef.current.delete(questionId);
        failedSavesRef.current.delete(questionId);
        setFailedQuestionIds(new Set(failedSavesRef.current));
        if (failedSavesRef.current.size === 0) setSaveError(null);
        refreshSaveStatus();
      },
      (caught: unknown) => {
        if (saveChainsRef.current.get(questionId) !== request) return;
        saveChainsRef.current.delete(questionId);
        failedSavesRef.current.add(questionId);
        setFailedQuestionIds(new Set(failedSavesRef.current));
        setSaveError(caught instanceof Error ? caught.message : 'Jawaban belum tersimpan.');
        refreshSaveStatus();
      },
    );
  };

  const manualSubmit = () => {
    if (failedSavesRef.current.size > 0) {
      setError('Simpan ulang jawaban yang ditandai sebelum mengumpulkan attempt.');
      return;
    }
    const unanswered = payload.questions.length - answeredCount;
    const message = `${unanswered > 0 ? `Masih ada ${unanswered} soal belum dijawab.` : 'Semua soal telah dijawab.'} Kumpulkan sekarang?`;
    if (window.confirm(message)) void submit();
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-white dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
        <div className="mx-auto grid max-w-5xl grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4">
          <button type="button" disabled={submitting} onClick={() => { if (window.confirm('Keluar dari exam? Attempt tersimpan dan dapat dilanjutkan sebelum waktu habis.')) navigate('/'); }} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"><LogOut className="h-5 w-5" /><span className="hidden sm:inline">Keluar</span></button>
          <div className="min-w-0 text-center"><p className="text-xs text-secondary sm:text-sm">Soal {currentIndex + 1} dari {payload.questions.length}</p><p className="hidden truncate text-xs font-semibold text-primary sm:block">{TRACKS[payload.track].shortLabel} · {payload.frameworkYear} · {payload.subtestName}</p></div>
          <div className="flex items-center gap-2">
            <div role="timer" className={cn('flex items-center gap-2 rounded-lg px-3 py-2 font-mono text-sm font-bold', remaining !== null && remaining <= 60 ? 'bg-red-50 text-red-700 dark:text-red-300 dark:bg-red-950/40' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200')} aria-label={`Sisa waktu ${formatTime(remaining ?? 0)}`}><Clock className="h-4 w-4" aria-hidden="true" /><span aria-hidden="true">{formatTime(remaining ?? 0)}</span></div>
            <ThemeToggle className="hidden sm:inline-flex" />
          </div>
        </div>
        <div className="mx-auto mt-3 h-1.5 max-w-5xl overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={0} aria-valuemax={payload.questions.length} aria-valuenow={answeredCount} aria-label="Soal terjawab"><div className="progress-bar h-full bg-primary" style={{ width: `${progress}%` }} /></div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div className="mx-auto max-w-3xl">
          {error && <Alert tone="error" className="mb-5"><p>{error}</p><Button variant="secondary" className="mt-3" loading={submitting} onClick={() => void submit()}>Coba Kumpulkan Lagi</Button></Alert>}
          {saveError && (
            <Alert tone="warning" className="mb-5">
              <p>Status simpan: {saveError} Jawaban terakhir yang berhasil dikonfirmasi server tetap aman.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-xs font-bold">Kirim ulang pada:</span>{failedNumbers.map((number) => <button key={number} type="button" onClick={() => setCurrentIndex(number - 1)} className="rounded-lg bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950 hover:bg-amber-300 dark:bg-amber-800 dark:text-amber-100">Soal {number}</button>)}</div>
            </Alert>
          )}
          <Alert tone="info" className="mb-5">{payload.scoringMode === 'weighted' ? `Paket ${TRACKS[payload.track].label}: pilih satu opsi. Bobot jawaban dihitung server dan baru ditampilkan pada review; bukan passing grade resmi.` : `${TRACKS[payload.track].label} · acuan ${payload.frameworkYear}: jawaban benar bernilai ${payload.pointsPerQuestion} poin pada paket ini. Persentase bukan skor resmi/IRT.`}</Alert>
          <p className="mb-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-secondary dark:bg-slate-900">Sumber: {payload.sourceUrl ? <a href={payload.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">{payload.sourceName}</a> : payload.sourceName} · {payload.licenseNote} {payload.licenseUrl && <a href={payload.licenseUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">Baca lisensi</a>}</p>
          <div className="mb-3 flex items-center justify-between gap-3 text-xs"><span className="font-bold uppercase tracking-widest text-primary">{question.difficulty}</span><span className="flex items-center gap-1 text-secondary" role="status">{saveState === 'saving' ? <><Save className="h-4 w-4 animate-pulse" /> Menyimpan...</> : saveState === 'error' ? 'Belum tersimpan' : <><Check className="h-4 w-4 text-green-700 dark:text-green-300" /> Tersimpan di server</>}</span></div>
          <h1 className="text-xl font-bold leading-relaxed text-slate-900 dark:text-white sm:text-2xl">{question.prompt}</h1>
          <div className="mt-6 space-y-3" role="group" aria-label="Pilihan jawaban">
            {question.options.map((option, optionIndex) => {
              const selected = answers[question.id] === optionIndex;
              return <button key={optionIndex} type="button" disabled={submitting} onClick={() => selectAnswer(optionIndex)} aria-pressed={selected} className={cn('flex w-full items-start gap-4 rounded-xl border-2 p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60', selected ? 'border-primary bg-primary/5 text-slate-900 dark:text-white' : 'border-slate-100 text-slate-700 hover:border-primary/50 dark:border-slate-800 dark:text-slate-300')}><span className={cn('flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold', selected ? 'border-primary bg-primary text-white' : 'border-slate-300 dark:border-slate-600')}>{String.fromCharCode(65 + optionIndex)}</span><span className="leading-relaxed">{option}</span></button>;
            })}
          </div>

          <nav className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800" aria-label="Navigasi nomor soal">
            <div className="mb-3 flex justify-between text-sm"><h2 className="font-bold dark:text-white">Navigasi Soal</h2><span className="text-xs text-secondary">{answeredCount}/{payload.questions.length} terjawab</span></div>
            <div className="flex flex-wrap gap-2">{payload.questions.map((item, index) => <button key={item.id} type="button" onClick={() => setCurrentIndex(index)} className={cn('h-10 w-10 rounded-lg border text-sm font-bold', failedQuestionIds.has(item.id) ? 'border-red-500 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' : answers[item.id] !== undefined ? 'border-primary/30 bg-primary/10 text-primary' : 'border-slate-200 text-secondary dark:border-slate-700 dark:text-slate-300', index === currentIndex && 'border-primary bg-primary text-white dark:text-white')} aria-label={`Soal ${index + 1}${failedQuestionIds.has(item.id) ? ', gagal disimpan' : answers[item.id] !== undefined ? ', sudah dijawab' : ', belum dijawab'}`} aria-current={index === currentIndex ? 'step' : undefined}>{index + 1}</button>)}</div>
          </nav>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900 sm:p-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <Button variant="secondary" disabled={currentIndex === 0 || submitting} onClick={() => setCurrentIndex((value) => Math.max(0, value - 1))}><ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline">Kembali</span></Button>
          {currentIndex === payload.questions.length - 1 ? <Button onClick={manualSubmit} loading={submitting} className="bg-green-700 hover:bg-green-800"><Send className="h-4 w-4" /> Selesai & Kumpulkan</Button> : <Button disabled={submitting} onClick={() => setCurrentIndex((value) => Math.min(payload.questions.length - 1, value + 1))}>Lanjut <ChevronRight className="h-4 w-4" /></Button>}
        </div>
      </footer>
    </div>
  );
}
