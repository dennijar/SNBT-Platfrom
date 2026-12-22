import { BookOpen, CheckCircle2, ExternalLink, ShieldCheck, Target, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TRACKS, TRACK_IDS } from '../../shared/tracks';
import { Alert, Card, PageHeader } from '../components/Ui';

const references = {
  cpns: { label: 'Kepmen PANRB 674/2026', url: 'https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf' },
  kedinasan: { label: 'Kepmen PANRB 406/2026', url: 'https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb406.pdf' },
  snbt: { label: 'Informasi SNPMB 2027', url: 'https://files.snpmb.id/web2027/Informasi%20SNPMB%202027.pdf' },
};

const snbt2026Reference = { label: 'Paparan Informasi SNPMB 2026', url: 'https://files.snpmb.id/web2026/Paparan%20Informasi%20SNPMB%202026%20untuk%20Peluncuran.pdf' };

const externalAttribution = {
  sourceUrl: 'https://github.com/GodzillaCupu/latihan-seleksi-kerja/tree/01459b43626a3cc93b81797253c4f0685a2c4334/packages/db/seed-data',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

export function AboutPage() {
  return (
    <div className="fade-in">
      <PageHeader
        title="Visi & Misi IdeaLearn"
        description="Ruang belajar mandiri untuk SKD CPNS, SKD Sekolah Kedinasan, dan SNBT—dengan sumber yang jelas dan hasil latihan yang tidak menyesatkan."
        actions={<Link to="/learn" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white">Mulai Belajar</Link>}
      />

      <section className="grid gap-6 lg:grid-cols-2" aria-label="Visi dan misi">
        <Card className="relative overflow-hidden bg-[linear-gradient(135deg,#4f46e5_0%,#1e3a8a_100%)] p-6 text-white sm:p-8">
          <Target className="h-9 w-9" aria-hidden="true" />
          <h2 className="mt-5 text-2xl font-bold">Visi</h2>
          <p className="mt-3 leading-relaxed text-indigo-100">Menjadi ruang belajar yang membantu setiap pelajar Indonesia membangun kesiapan secara mandiri, terarah, dan dapat dipertanggungjawabkan—tanpa janji kelulusan atau klaim sebagai lembaga seleksi resmi.</p>
        </Card>
        <Card className="p-6 sm:p-8">
          <Users className="h-9 w-9 text-primary" aria-hidden="true" />
          <h2 className="mt-5 text-2xl font-bold dark:text-white">Misi</h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-secondary">
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-700 dark:text-green-300" />Memisahkan jalur CPNS, Sekolah Kedinasan, dan SNBT beserta tahun acuannya.</li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-700 dark:text-green-300" />Mengkurasi materi resmi dan tautan latihan eksternal tanpa menyalin konten tanpa izin.</li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-700 dark:text-green-300" />Menyediakan checklist berprogres, tryout ber-timer server, serta pembahasan setelah submit.</li>
            <li className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-700 dark:text-green-300" />Menjelaskan poin mentah, skor maksimum, dan persentase latihan secara transparan.</li>
          </ul>
        </Card>
      </section>

      <section className="mt-8" aria-labelledby="track-principles">
        <div className="flex items-center gap-3"><BookOpen className="h-6 w-6 text-primary" /><h2 id="track-principles" className="text-xl font-bold dark:text-white">Tiga jalur, ketentuan yang tidak dicampur</h2></div>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {TRACK_IDS.map((trackId) => {
            const track = TRACKS[trackId];
            const reference = references[trackId];
            return (
              <Card key={trackId} className="flex flex-col p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">{track.shortLabel}</p>
                <h3 className="mt-2 text-lg font-bold dark:text-white">{track.label}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{track.description}</p>
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-secondary dark:bg-slate-800/60">
                  <p className="font-bold text-slate-700 dark:text-slate-200">{track.frameworkLabel}</p>
                  <p className="mt-2">{track.officialSummary}</p>
                  <p className="mt-2">{track.scoringSummary}</p>
                </div>
                <a href={reference.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline">Buka acuan {reference.label}<ExternalLink className="h-4 w-4" /></a>
                {trackId === 'snbt' && <a href={snbt2026Reference.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline">Buka acuan {snbt2026Reference.label}<ExternalLink className="h-4 w-4" /></a>}
                <Link to={`/learn?track=${trackId}`} className="mt-3 text-sm font-bold text-primary hover:underline">Lihat daftar belajar {track.shortLabel} →</Link>
              </Card>
            );
          })}
        </div>
      </section>

      <section id="atribusi" className="mt-8 scroll-mt-24" aria-labelledby="attribution-title">
        <Card className="p-5 sm:p-6">
          <h2 id="attribution-title" className="text-xl font-bold dark:text-white">Atribusi & verifikasi sumber</h2>
          <p className="mt-3 text-sm leading-relaxed text-secondary">Paket “Kurasi Eksternal CC BY” memuat 18 soal dari <a href={externalAttribution.sourceUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">GodzillaCupu dan kontributor</a>, © 2026, berlisensi <a href={externalAttribution.licenseUrl} target="_blank" rel="noreferrer" className="font-bold text-primary hover:underline">CC BY 4.0</a>. IdeaLearn memilih soal, menambahkan label kesulitan, dan memutar urutan opsi; prompt, opsi, kunci semantik, pembahasan, dan bobot dipertahankan. Setiap soal memiliki kode sumber yang dapat dicocokkan dengan snapshot lokal beserta hash berkasnya. Review mengganti item `tiu-001` yang kunci kosakatanya meragukan dengan `tiu-022` yang objektif. Soal tersebut buatan kontributor, bukan naskah resmi. Item di luar kurasi belum direview.</p>
          <p className="mt-3 text-sm leading-relaxed text-secondary">Kepmen PANRB 674/2026, Kepmen PANRB 406/2026, Informasi SNPMB 2026, Informasi SNPMB 2027, dan siaran pers peluncuran 2027 diperiksa langsung pada 18 Desember 2026. Pemeriksaan ini memverifikasi dokumen dan angka yang dikutip, bukan mereview seluruh kunci soal atau menjamin tidak ada pembaruan setelah tanggal tersebut.</p>
        </Card>
      </section>

      <Alert tone="warning" className="mt-8"><span className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0" /><span><strong>Kebijakan soal dan skor.</strong> Soal original IdeaLearn dan soal eksternal berlisensi diberi label serta atribusi terpisah. Konten tanpa izin reuse hanya ditautkan, tidak disalin; akses publik bukan izin reproduksi. Hasil latihan bukan skor resmi CAT/UTBK, skor IRT, passing grade, atau jaminan kelulusan. Selalu periksa pengumuman terbaru BKN, KemenPANRB, instansi kedinasan, dan SNPMB.</span></span></Alert>
    </div>
  );
}
