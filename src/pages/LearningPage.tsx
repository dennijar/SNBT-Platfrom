import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ExternalLink, Filter, RotateCcw } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { LearningResource } from '../../shared/types';
import { isTrackId, TRACKS, TRACK_IDS } from '../../shared/tracks';
import type { TrackId } from '../../shared/tracks';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';

const typeLabels = {
  original: 'Materi IdeaLearn',
  official: 'Sumber resmi',
  'external-practice': 'Latihan eksternal',
  guide: 'Panduan',
};

export function LearningPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const trackParam = searchParams.get('track');
  const selectedTrack: TrackId | 'all' = isTrackId(trackParam) ? trackParam : 'all';
  const [items, setItems] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = selectedTrack === 'all' ? '' : `?track=${selectedTrack}`;
      setItems(await api.get<LearningResource[]>(`/api/learning-resources${query}`));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Daftar belajar tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }, [selectedTrack]);

  useEffect(() => { void reload(); }, [reload, reloadKey]);

  const completedCount = items.filter((item) => item.completed).length;
  const progress = items.length ? Math.round((completedCount / items.length) * 100) : 0;
  const groups = useMemo(() => TRACK_IDS.map((track) => ({
    track,
    items: items.filter((item) => item.track === track),
  })).filter((group) => group.items.length > 0), [items]);

  const toggle = async (resource: LearningResource) => {
    setSavingId(resource.id);
    setError(null);
    try {
      await api.put(`/api/learning-resources/${resource.id}/progress`, { completed: !resource.completed });
      const completedAt = resource.completed ? null : new Date().toISOString();
      setItems((previous) => previous.map((item) => item.id === resource.id ? { ...item, completed: !item.completed, completedAt } : item));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Progres tidak dapat disimpan.');
    } finally {
      setSavingId(null);
    }
  };

  const changeTrack = (value: string) => {
    if (value === 'all') setSearchParams({});
    else setSearchParams({ track: value });
  };

  return (
    <div className="fade-in">
      <PageHeader title="Belajar Mandiri" description="Kurasi materi resmi dan tautan latihan internet, disertai checklist yang tersimpan ke akun Anda. Pilih jalur lalu tandai materi yang sudah dipelajari." />
      <Alert tone="info" className="mb-6"><span className="flex gap-3"><BookOpen className="mt-0.5 h-5 w-5 flex-shrink-0" /><span><strong>Periksa sumber dan lisensi pada setiap kartu.</strong> Konten tanpa izin reuse hanya ditautkan, tidak disalin. Soal eksternal yang benar-benar diimpor memiliki lisensi dan atribusi eksplisit; label original, eksternal, dan sumber resmi tidak disamarkan.</span></span></Alert>

      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-sm">
            <label htmlFor="learning-track" className="mb-2 flex items-center gap-2 text-sm font-bold dark:text-white"><Filter className="h-4 w-4" /> Filter jalur belajar</label>
            <select id="learning-track" value={selectedTrack} onChange={(event) => changeTrack(event.target.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="all">Semua jalur</option>
              {TRACK_IDS.map((track) => <option key={track} value={track}>{TRACKS[track].label}</option>)}
            </select>
          </div>
          <div className="min-w-52 flex-1 sm:max-w-md">
            <div className="mb-2 flex justify-between gap-3 text-sm"><span className="font-bold dark:text-white">Progres checklist</span><span className="text-secondary" role="status">{completedCount}/{items.length} materi · {progress}%</span></div>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={completedCount} aria-label="Materi belajar selesai"><div className="h-full rounded-full bg-green-600 transition-[width]" style={{ width: `${progress}%` }} /></div>
          </div>
        </div>
      </Card>

      {loading ? <LoadingPage label="Memuat daftar belajar..." /> : error && items.length === 0 ? <><Alert tone="error">{error}</Alert><Button className="mt-4" onClick={() => setReloadKey((value) => value + 1)}><RotateCcw className="h-4 w-4" /> Coba Lagi</Button></> : items.length === 0 ? <EmptyState icon={<BookOpen className="h-12 w-12" />} title="Belum ada materi" description="Belum ada materi aktif untuk filter ini." /> : (
        <>
          {error && <Alert tone="error" className="mb-5">{error}</Alert>}
          {groups.map((group) => (
            <section key={group.track} className="mb-8" aria-labelledby={`learning-${group.track}`}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div><p className="text-xs font-bold uppercase tracking-widest text-primary">{TRACKS[group.track].shortLabel}</p><h2 id={`learning-${group.track}`} className="mt-1 text-xl font-bold dark:text-white">{TRACKS[group.track].label}</h2></div>
                <p className="text-xs text-secondary">{TRACKS[group.track].frameworkLabel}</p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {group.items.map((resource) => (
                  <Card key={resource.id} className={`p-5 transition-colors ${resource.completed ? 'border-green-300 bg-green-50/40 dark:border-green-900 dark:bg-green-950/20' : ''}`}>
                    <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary">{typeLabels[resource.resourceType]}</span><span className="text-secondary">{resource.subtestName}</span>{resource.frameworkYear && <span className="rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Tahun {resource.frameworkYear}</span>}</div>
                    <h3 className="mt-3 text-lg font-bold leading-snug dark:text-white">{resource.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-secondary">{resource.description}</p>
                    <p className="mt-3 text-xs text-secondary"><strong className="text-slate-700 dark:text-slate-200">Sumber:</strong> {resource.sourceName} · sekitar {resource.estimatedMinutes} menit</p>
                    <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><strong>Catatan penggunaan:</strong> {resource.licenseNote} {resource.licenseUrl && <a href={resource.licenseUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex font-bold underline">Baca lisensi sumber <ExternalLink className="ml-1 h-3 w-3" /></a>}</p>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <a href={resource.sourceUrl} target="_blank" rel="noreferrer" aria-label={`Buka sumber ${resource.title}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-primary hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Buka sumber <ExternalLink className="h-4 w-4" /></a>
                      <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-bold ${resource.completed ? 'text-green-800 dark:text-green-200' : 'text-slate-600 dark:text-slate-300'}`}>
                        <input type="checkbox" checked={resource.completed} disabled={savingId === resource.id} onChange={() => void toggle(resource)} aria-label={`${resource.completed ? 'Batalkan' : 'Tandai'} selesai: ${resource.title}`} className="h-5 w-5 accent-green-700" />
                        <span className="flex items-center gap-1">{resource.completed && <Check className="h-4 w-4" />}{savingId === resource.id ? 'Menyimpan...' : resource.completed ? 'Selesai dipelajari' : 'Tandai selesai'}</span>
                      </label>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
