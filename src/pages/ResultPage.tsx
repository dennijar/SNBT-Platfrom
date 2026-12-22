import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Lightbulb, RotateCcw } from 'lucide-react';
import type { AttemptResult } from '../../shared/types';
import { TRACKS } from '../../shared/tracks';
import { Alert, Button, Card, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';
import { cn, formatDate, formatTime } from '../lib/utils';

export function ResultPage() {
  const { attemptId } = useParams();
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!attemptId) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await api.get<AttemptResult>(`/api/attempts/${attemptId}/result`));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Hasil tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => { void reload(); }, [reload]);

  if (loading) return <LoadingPage label="Memuat hasil dari server..." />;
  if (error || !result) return <><Alert tone="error">{error || 'Hasil tidak tersedia.'}</Alert><div className="mt-4 flex gap-3"><Button onClick={() => void reload()}>Coba Lagi</Button>{attemptId && <Link to={`/exam/${attemptId}`} className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold dark:border-slate-700 dark:text-white">Buka Attempt</Link>}</div></>;

  const answeredCount = Object.keys(result.answers).length;
  const expired = new Date(result.submittedAt).getTime() >= new Date(result.endsAt).getTime();
  const weighted = result.scoringMode === 'weighted';
  const disclaimer = result.track === 'snbt' ? 'bukan skor resmi SNBT/IRT' : 'bukan skor resmi CAT BKN';

  return (
    <div className="fade-in">
      <PageHeader title={expired ? 'Waktu Telah Berakhir' : 'Ujian Selesai!'} description={`${result.tryoutTitle} • ${TRACKS[result.track].label} • ${result.subtestName} • ${formatDate(result.submittedAt)}`} />
      <Card className="p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto h-16 w-16 text-green-700 dark:text-green-300" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-bold dark:text-white">Skor Latihan: {result.score}%</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-secondary">Hasil dihitung server dari jawaban yang tersimpan. Ini adalah persentase paket latihan, <strong>{disclaimer}</strong>, passing grade, atau prediksi kelulusan.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl bg-primary/10 p-4"><p className="text-xs text-secondary">Poin mentah</p><p className="mt-1 text-2xl font-bold text-primary">{result.rawScore}<span className="text-sm font-semibold">/{result.maxScore}</span></p></div>
          <div className="rounded-xl bg-violet-50 p-4 dark:bg-violet-950/30"><p className="text-xs text-secondary">Persentase</p><p className="mt-1 text-2xl font-bold text-violet-700 dark:text-violet-300">{result.score}%</p></div>
          <div className="rounded-xl bg-green-50 p-4 dark:bg-green-950/30"><p className="text-xs text-secondary">{weighted ? 'Nilai penuh' : 'Benar'}</p><p className="mt-1 text-2xl font-bold text-green-700 dark:text-green-300">{result.correctCount}/{result.totalQuestions}</p></div>
          <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/30"><p className="text-xs text-secondary">Terjawab</p><p className="mt-1 text-2xl font-bold text-blue-600">{answeredCount}/{result.totalQuestions}</p></div>
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-slate-800"><p className="text-xs text-secondary">Durasi</p><p className="mt-1 text-2xl font-bold dark:text-white">{formatTime(result.durationSeconds)}</p></div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-secondary">{weighted ? `Mode weighted: setiap opsi memiliki bobot 0–${result.pointsPerQuestion}; kosong bernilai 0. Angka benar di atas berarti jawaban dengan bobot maksimum.` : `Mode binary: jawaban benar bernilai ${result.pointsPerQuestion} poin; salah/kosong bernilai 0.`} Maksimum dihitung dari soal pada paket ini, bukan struktur resmi penuh.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/tryout" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white"><RotateCcw className="h-4 w-4" /> Try Out Lain</Link><Link to="/history" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 px-5 py-2 text-sm font-bold dark:border-slate-700 dark:text-white">Lihat Riwayat</Link><Link to="/" className="inline-flex min-h-10 items-center justify-center px-5 py-2 text-sm font-bold text-secondary">Dashboard</Link></div>
      </Card>

      <aside className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-secondary dark:bg-slate-900" aria-label="Atribusi sumber soal">
        <strong className="text-slate-700 dark:text-slate-200">Atribusi soal:</strong> {result.sourceUrl ? <a href={result.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">{result.sourceName}</a> : result.sourceName}. {result.licenseNote} {result.licenseUrl && <a href={result.licenseUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">Baca lisensi sumber</a>}
      </aside>

      <section className="mt-8" aria-labelledby="review-title">
        <h2 id="review-title" className="text-xl font-bold dark:text-white">Review Jawaban & Pembahasan</h2>
        <p className="mt-1 text-sm text-secondary">Kunci, bobot opsi, dan pembahasan diambil dari server setelah attempt berstatus submitted.</p>
        <div className="mt-5 space-y-5">
          {result.questions.map((question, questionIndex) => {
            const selected = result.answers[question.id];
            const earned = selected === undefined ? null : weighted ? question.optionScores?.[selected] ?? 0 : selected === question.correctOption ? result.pointsPerQuestion : 0;
            const correct = earned === result.pointsPerQuestion;
            const unanswered = selected === undefined;
            return (
              <Card key={question.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-widest text-primary">Soal {questionIndex + 1} • {question.difficulty}{question.sourceCode && <span className="ml-2 normal-case tracking-normal text-secondary">· sumber {question.sourceCode}</span>}</span><span className={cn('rounded-full px-3 py-1 text-xs font-bold', unanswered ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : correct ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300')}>{unanswered ? 'Tidak Dijawab' : correct ? weighted ? 'Nilai Penuh' : 'Benar' : 'Kurang Tepat'}{earned !== null && <span className="ml-1">· {earned}/{result.pointsPerQuestion} poin</span>}</span></div>
                <h3 className="mt-4 font-bold leading-relaxed dark:text-white">{question.prompt}</h3>
                <div className="mt-5 space-y-2">{question.options.map((option, optionIndex) => {
                  const optionScore = question.optionScores?.[optionIndex];
                  const isKey = weighted ? optionScore === result.pointsPerQuestion : optionIndex === question.correctOption;
                  const isUser = optionIndex === selected;
                  return <div key={optionIndex} className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed', isKey ? 'border-green-400 bg-green-50 dark:border-green-800 dark:bg-green-950/30' : isUser ? 'border-red-400 bg-red-50 dark:border-red-800 dark:bg-red-950/30' : 'border-slate-200 dark:border-slate-800')}><span className={cn('flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold', isKey ? 'bg-green-700 text-white' : isUser ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800')}>{String.fromCharCode(65 + optionIndex)}</span><span className="flex-1 dark:text-slate-200">{option}</span><span className="flex flex-col items-end text-[10px] font-bold">{weighted && optionScore !== undefined && <span className="text-slate-500 dark:text-slate-300">Bobot {optionScore}</span>}{isUser && <span className={isKey ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}>Jawaban Anda</span>}{isKey && <span className="text-green-700 dark:text-green-300">{weighted ? 'Bobot Tertinggi' : 'Kunci Jawaban'}</span>}</span></div>;
                })}</div>
                <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30"><h4 className="flex items-center gap-2 font-bold text-blue-900 dark:text-blue-100"><Lightbulb className="h-5 w-5" /> Pembahasan</h4><ol className="mt-3 space-y-2 text-sm leading-relaxed text-blue-800 dark:text-blue-200">{question.solutionSteps.map((step, index) => <li key={index} className="flex gap-3"><strong>{index + 1}.</strong><span>{step}</span></li>)}</ol>{question.tip && <p className="mt-3 border-t border-blue-200 pt-3 text-xs italic leading-relaxed text-blue-700 dark:border-blue-800 dark:text-blue-300"><strong>Tips:</strong> {question.tip}</p>}</div>
              </Card>
            );
          })}
        </div>
      </section>
      <p className="mt-6 flex items-center gap-2 text-xs text-secondary"><Clock className="h-4 w-4" /> Attempt dimulai {formatDate(result.startedAt)} dan berakhir {formatDate(result.endsAt)}.</p>
    </div>
  );
}
