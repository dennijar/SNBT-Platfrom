import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import type { MajorProgram } from '../../shared/types';
import { Alert, Button, Card, EmptyState, LoadingPage, PageHeader } from '../components/Ui';
import { api } from '../lib/api';
import { cn, formatNumber } from '../lib/utils';

export function MajorsPage() {
  const [items, setItems] = useState<MajorProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [university, setUniversity] = useState('');
  const [level, setLevel] = useState('');
  const [choice, setChoice] = useState<1 | 2>(1);
  const [choices, setChoices] = useState<Record<1 | 2, string | null>>({ 1: null, 2: null });

  useEffect(() => {
    api.get<MajorProgram[]>('/api/majors')
      .then(setItems)
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Data jurusan tidak dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  const universities = useMemo(() => [...new Set(items.map((item) => item.university))].sort(), [items]);
  const filtered = useMemo(() => items.filter((item) => {
    const needle = search.trim().toLowerCase();
    return (!needle || `${item.university} ${item.program}`.toLowerCase().includes(needle))
      && (!university || item.university === university)
      && (!level || item.level === level);
  }), [items, search, university, level]);

  if (loading) return <LoadingPage label="Memuat data resmi SNPMB..." />;
  if (error) return <Alert tone="error">{error}</Alert>;

  const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';

  return (
    <div className="fade-in">
      <PageHeader title="Navigasi Jurusan" description="Khusus jalur SNBT: data peminat dan diterima dari tabel resmi SNPMB 2026, lengkap dengan sumber dan tahun." />
      <Alert tone="info" className="mb-6">Dataset ini memuat prodi pada tabel <strong>“Prodi dengan Peminat Terbanyak SNBT 2026”</strong>, bukan seluruh prodi Indonesia. Rasio diterima/peminat bukan daya tampung dan bukan prediksi peluang individu.</Alert>

      <div className="mb-5 flex gap-2" aria-label="Pilih prioritas">
        {([1, 2] as const).map((value) => <button key={value} type="button" onClick={() => setChoice(value)} aria-pressed={choice === value} className={cn('rounded-lg px-5 py-2.5 text-sm font-bold', choice === value ? 'bg-primary text-white' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>Pilihan {value}{choices[value] && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-green-400" aria-label="sudah dipilih" />}</button>)}
      </div>

      <Card className="mb-6 grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2"><label htmlFor="major-search" className="sr-only">Cari universitas atau program</label><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" /><input id="major-search" value={search} onChange={(event) => setSearch(event.target.value)} className={cn(inputClass, 'pl-10')} placeholder="Cari PTN atau program studi..." /></div>
        <div><label htmlFor="university-filter" className="sr-only">Filter universitas</label><select id="university-filter" value={university} onChange={(event) => setUniversity(event.target.value)} className={inputClass}><option value="">Semua perguruan tinggi</option>{universities.map((name) => <option key={name}>{name}</option>)}</select></div>
        <div><label htmlFor="level-filter" className="sr-only">Filter jenjang</label><select id="level-filter" value={level} onChange={(event) => setLevel(event.target.value)} className={inputClass}><option value="">Semua jenjang</option><option value="S1">S1</option><option value="D4">D4</option><option value="D3">D3</option></select></div>
      </Card>

      {filtered.length === 0 ? <EmptyState icon={<Search className="h-12 w-12" />} title="Data tidak ditemukan" description="Ubah kata kunci atau filter untuk melihat program lain dalam dataset resmi ini." action={<Button variant="secondary" onClick={() => { setSearch(''); setUniversity(''); setLevel(''); }}>Reset Filter</Button>} /> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filtered.map((major) => {
            const ratio = major.applicants ? major.accepted / major.applicants * 100 : 0;
            const selectedFor = (Object.entries(choices) as Array<[string, string | null]>).find(([, id]) => id === major.id)?.[0];
            return (
              <Card key={major.id} className={cn('p-5', selectedFor && 'border-primary ring-1 ring-primary')}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">{major.level} • SNBT {major.year}</p><h2 className="mt-2 text-lg font-bold dark:text-white">{major.program}</h2><p className="mt-1 text-sm text-secondary">{major.university}</p></div>{selectedFor && <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">Pilihan {selectedFor}</span>}</div>
                <div className="mt-5 grid grid-cols-3 gap-3 text-center"><div className="rounded-xl bg-blue-50 p-3 dark:bg-blue-950/30"><p className="text-xs text-secondary">Peminat</p><p className="mt-1 text-xl font-bold dark:text-white">{formatNumber(major.applicants)}</p></div><div className="rounded-xl bg-green-50 p-3 dark:bg-green-950/30"><p className="text-xs text-secondary">Diterima</p><p className="mt-1 text-xl font-bold dark:text-white">{formatNumber(major.accepted)}</p></div><div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30"><p className="text-xs text-secondary">Rasio</p><p className="mt-1 text-xl font-bold dark:text-white">{ratio.toFixed(2).replace('.', ',')}%</p></div></div>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><a href={major.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Sumber resmi SNPMB {major.year} <ExternalLink className="h-3.5 w-3.5" /></a><Button variant={choices[choice] === major.id ? 'secondary' : 'primary'} onClick={() => setChoices((previous) => ({ ...previous, [choice]: previous[choice] === major.id ? null : major.id }))}>{choices[choice] === major.id ? 'Batalkan Pilihan' : `Pilih untuk Pilihan ${choice}`}</Button></div>
                <p className="mt-3 text-[11px] leading-relaxed text-secondary">{major.sourceName} • diperbarui {new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${major.sourceUpdatedAt}T00:00:00Z`))}</p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
