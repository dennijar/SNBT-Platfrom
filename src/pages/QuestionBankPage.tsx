import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FileQuestion, Search, ShieldCheck } from 'lucide-react';
import type { Paginated, QuestionBankItem, TryoutSummary } from '../../shared/types';
import { isTrackId, TRACKS, TRACK_IDS } from '../../shared/tracks';
import type { TrackId } from '../../shared/tracks';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';

interface Filters {
  q: string;
  track: TrackId | '';
  tryoutId: string;
  subtestId: string;
  difficulty: string;
}

const emptyFilters: Filters = { q: '', track: '', tryoutId: '', subtestId: '', difficulty: '' };
const inputClass = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

export function QuestionBankPage() {
  const [tryouts, setTryouts] = useState<TryoutSummary[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paginated<QuestionBankItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<TryoutSummary[]>('/api/tryouts')
      .then((items) => { if (active) setTryouts(items); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : 'Subtes tidak dapat dimuat.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: '5' });
    if (filters.q) params.set('q', filters.q);
    if (filters.track) params.set('track', filters.track);
    if (filters.tryoutId) params.set('tryoutId', filters.tryoutId);
    if (filters.subtestId) params.set('subtestId', filters.subtestId);
    if (filters.difficulty) params.set('difficulty', filters.difficulty);
    api.get<Paginated<QuestionBankItem>>(`/api/questions?${params}`)
      .then((result) => { if (active) setData(result); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : 'Bank soal tidak dapat dimuat.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page, reloadKey]);

  const visibleTryouts = useMemo(() => tryouts.filter((tryout) => (
    (!filters.track || tryout.track === filters.track)
    && (!filters.tryoutId || tryout.id === filters.tryoutId)
  )), [tryouts, filters.track, filters.tryoutId]);
  const subtests = useMemo(() => visibleTryouts.flatMap((tryout) => tryout.subtests.map((subtest) => ({
    ...subtest,
    tryoutTitle: tryout.title,
    frameworkYear: tryout.frameworkYear,
  }))), [visibleTryouts]);

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setFilters((previous) => ({ ...previous, q: searchInput.trim() }));
  };

  const updateFilter = (key: 'track' | 'tryoutId' | 'subtestId' | 'difficulty', value: string) => {
    setPage(1);
    setFilters((previous) => ({
      ...previous,
      [key]: key === 'track' && value && !isTrackId(value) ? '' : value,
      ...(key === 'track' ? { tryoutId: '', subtestId: '' } : {}),
      ...(key === 'tryoutId' ? { subtestId: '' } : {}),
    }));
  };

  const reset = () => {
    setSearchInput('');
    setFilters(emptyFilters);
    setPage(1);
  };

  return (
    <div className="fade-in">
      <PageHeader title="Bank Soal Latihan" description="Telusuri soal original IdeaLearn dan kontributor eksternal berlisensi berdasarkan jalur, tahun, tryout, subtes, dan tingkat kesulitan." actions={<Link to="/tryout" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Mulai Try Out</Link>} />
      <Alert tone="info" className="mb-6"><span className="flex gap-2"><ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0" /><span>Mode penelusuran tidak menampilkan kunci, bobot opsi, atau pembahasan; ketiganya hanya diberikan server setelah attempt dikumpulkan. Setiap kartu membedakan soal original dan eksternal serta menampilkan atribusi. Semua soal adalah latihan, bukan naskah resmi; <Link to="/learn" className="font-bold underline">lihat kurasi belajar</Link>.</span></span></Alert>

      <Card className="mb-6 p-4">
        <form onSubmit={applySearch} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Filter bank soal">
          <div className="relative md:col-span-2 xl:col-span-1"><label htmlFor="question-search" className="sr-only">Cari soal atau subtes</label><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" /><input id="question-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={100} className={`${inputClass} pl-10`} placeholder="Cari soal atau subtes..." /></div>
          <div><label htmlFor="question-track" className="sr-only">Filter jalur soal</label><select id="question-track" aria-label="Filter jalur soal" value={filters.track} onChange={(event) => updateFilter('track', event.target.value)} className={inputClass}><option value="">Semua jalur</option>{TRACK_IDS.map((track) => <option key={track} value={track}>{TRACKS[track].label}</option>)}</select></div>
          <div><label htmlFor="question-tryout" className="sr-only">Filter tryout</label><select id="question-tryout" aria-label="Filter tryout" value={filters.tryoutId} onChange={(event) => updateFilter('tryoutId', event.target.value)} className={inputClass}><option value="">Semua tryout</option>{tryouts.filter((tryout) => !filters.track || tryout.track === filters.track).map((tryout) => <option key={tryout.id} value={tryout.id}>{tryout.title} · {tryout.frameworkYear}</option>)}</select></div>
          <div><label htmlFor="question-subtest" className="sr-only">Filter subtes</label><select id="question-subtest" aria-label="Filter subtes" value={filters.subtestId} onChange={(event) => updateFilter('subtestId', event.target.value)} className={inputClass}><option value="">Semua subtes</option>{subtests.map((subtest) => <option key={subtest.id} value={subtest.id}>{subtest.name} · {subtest.frameworkYear}</option>)}</select></div>
          <div><label htmlFor="question-difficulty" className="sr-only">Filter tingkat kesulitan</label><select id="question-difficulty" aria-label="Filter tingkat kesulitan" value={filters.difficulty} onChange={(event) => updateFilter('difficulty', event.target.value)} className={inputClass}><option value="">Semua tingkat</option><option value="Mudah">Mudah</option><option value="Sedang">Sedang</option><option value="Sulit">Sulit</option></select></div>
          <Button type="submit"><Search className="h-4 w-4" /> Cari</Button>
        </form>
      </Card>

      {loading ? <LoadingPage label="Memuat bank soal..." /> : error || !data ? <><Alert tone="error">{error || 'Data tidak tersedia.'}</Alert><Button className="mt-4" onClick={() => setReloadKey((value) => value + 1)}>Coba Lagi</Button></> : data.items.length === 0 ? <EmptyState icon={<FileQuestion className="h-12 w-12" />} title="Soal tidak ditemukan" description="Ubah kata kunci atau filter. Hanya soal aktif pada try out yang dipublikasikan yang ditampilkan." action={<Button variant="secondary" onClick={reset}>Reset Filter</Button>} /> : (
        <>
          <p className="mb-4 text-sm text-secondary" role="status">{data.total} soal ditemukan • halaman {data.page} dari {Math.max(1, data.totalPages)}</p>
          <div className="space-y-5">
            {data.items.map((question, index) => (
              <Card key={question.id} className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-bold uppercase tracking-wider text-primary">{TRACKS[question.track].shortLabel} · {question.frameworkYear}</span><span className="text-secondary">•</span><span className="font-bold text-slate-600 dark:text-slate-300">{question.subtestName}</span><span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{question.difficulty}</span><span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{question.sourceType === 'original' ? 'Original' : 'Eksternal'}</span></div>
                <h2 className="mt-4 font-bold leading-relaxed dark:text-white">{(page - 1) * data.pageSize + index + 1}. {question.prompt}</h2>
                <ol className="mt-4 grid gap-2 sm:grid-cols-2">{question.options.map((option, optionIndex) => <li key={optionIndex} className="flex gap-3 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300"><strong className="text-primary">{String.fromCharCode(65 + optionIndex)}.</strong><span>{option}</span></li>)}</ol>
                <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-secondary dark:bg-slate-800/60">
                  <p>{question.tryoutTitle} · Sumber: {question.sourceUrl ? <a href={question.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">{question.sourceName}</a> : question.sourceName}</p>
                  {question.sourceCode && <p className="mt-1 font-mono font-bold text-slate-700 dark:text-slate-200">Kode item sumber: {question.sourceCode}</p>}
                  <p className="mt-1">{question.licenseNote}</p>
                  {question.licenseUrl && <a href={question.licenseUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block font-bold text-primary hover:underline">Baca lisensi sumber</a>}
                </div>
              </Card>
            ))}
          </div>
          <div className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="h-4 w-4" /> Sebelumnya</Button><span className="text-sm text-secondary">Halaman {page} / {Math.max(1, data.totalPages)}</span><Button variant="secondary" disabled={page >= data.totalPages} onClick={() => setPage((value) => value + 1)}>Berikutnya <ChevronRight className="h-4 w-4" /></Button></div>
        </>
      )}
    </div>
  );
}
