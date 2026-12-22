export const TRACK_IDS = ['cpns', 'kedinasan', 'snbt'] as const;
export type TrackId = (typeof TRACK_IDS)[number];
export type ScoringMode = 'binary' | 'weighted';
export type SourceType = 'original' | 'official' | 'external-practice' | 'guide';

export interface TrackMetadata {
  id: TrackId;
  label: string;
  shortLabel: string;
  description: string;
  frameworkLabel: string;
  officialSummary: string;
  scoringSummary: string;
}

export const TRACKS: Record<TrackId, TrackMetadata> = {
  cpns: {
    id: 'cpns',
    label: 'SKD CPNS',
    shortLabel: 'CPNS',
    description: 'TWK, TIU, dan TKP untuk persiapan Seleksi Kompetensi Dasar CPNS.',
    frameworkLabel: 'Acuan Kepmen PANRB 674/2026',
    officialSummary: 'Struktur resmi 2026: 110 soal/100 menit — TWK 30, TIU 35, TKP 45; maksimum 550.',
    scoringSummary: 'TWK/TIU: benar 5, salah/kosong 0. TKP: opsi 1–5, kosong 0. Ambang umum 65/80/166 hanya berlaku pada struktur resmi, bukan paket singkat IdeaLearn.',
  },
  kedinasan: {
    id: 'kedinasan',
    label: 'SKD Sekolah Kedinasan',
    shortLabel: 'Kedinasan',
    description: 'Fondasi TWK, TIU, dan TKP; seleksi lanjutan mengikuti instansi masing-masing.',
    frameworkLabel: 'Acuan Kepmen PANRB 406/2026',
    officialSummary: 'Struktur resmi 2026: 110 soal/100 menit — TWK 30, TIU 35, TKP 45; maksimum 550.',
    scoringSummary: 'TWK/TIU: benar 5, salah/kosong 0. TKP: opsi 1–5, kosong 0. Ambang umum 65/80/156 hanya berlaku pada struktur resmi, bukan paket singkat IdeaLearn.',
  },
  snbt: {
    id: 'snbt',
    label: 'SNBT',
    shortLabel: 'SNBT',
    description: 'Tes Potensi Skolastik dan Tes Literasi untuk persiapan UTBK-SNBT.',
    frameworkLabel: 'Acuan SNPMB 2026 dan informasi SNPMB 2027',
    officialSummary: 'Acuan resmi 2026 dan 2027: tujuh subtes, 160 butir/195 menit. Tahun 2026 memakai “Literasi dalam Bahasa Indonesia”; informasi 2027 mengganti istilah tersebut menjadi “Literasi Ilmu Pengetahuan”. Nama subtes dan angka paket latihan tidak disamakan dengan struktur resmi penuh.',
    scoringSummary: 'Skor IdeaLearn adalah poin mentah dan persentase latihan. Bukan skor UTBK, skor IRT, passing grade, atau prediksi kelulusan.',
  },
};

export function isTrackId(value: unknown): value is TrackId {
  return typeof value === 'string' && TRACK_IDS.includes(value as TrackId);
}
