# Atribusi, lisensi, dan verifikasi sumber IdeaLearn

Tanggal pemeriksaan: **18 Desember 2026**.

## Soal eksternal yang diimpor

Paket `Latihan SKD CPNS 2026 · Kurasi Eksternal CC BY` (`10000000-0000-4000-8000-000000000005`) memuat **18 soal kontributor eksternal**, bukan naskah resmi CPNS dan bukan bocoran.

- **Atribusi wajib:** “GodzillaCupu dan kontributor”, hak cipta © 2026.
- **Repositori:** [GodzillaCupu/latihan-seleksi-kerja](https://github.com/GodzillaCupu/latihan-seleksi-kerja)
- **Commit sumber yang dipin:** [`01459b43626a3cc93b81797253c4f0685a2c4334`](https://github.com/GodzillaCupu/latihan-seleksi-kerja/tree/01459b43626a3cc93b81797253c4f0685a2c4334)
- **Berkas data:** [`packages/db/seed-data/`](https://github.com/GodzillaCupu/latihan-seleksi-kerja/tree/01459b43626a3cc93b81797253c4f0685a2c4334/packages/db/seed-data)
- **Pernyataan lisensi konten:** [`LICENSE-CONTENT.md` pada commit yang sama](https://github.com/GodzillaCupu/latihan-seleksi-kerja/blob/01459b43626a3cc93b81797253c4f0685a2c4334/LICENSE-CONTENT.md)
- **Lisensi:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
- **Snapshot lokal tahan lama:** [`supabase/seed/provenance/godzilla-cupu-01459b43/LICENSE-CONTENT.md`](supabase/seed/provenance/godzilla-cupu-01459b43/LICENSE-CONTENT.md) berisi salinan pernyataan lisensi pada commit tersebut; [`selected-source.json`](supabase/seed/provenance/godzilla-cupu-01459b43/selected-source.json) memuat 18 item asli yang dipilih, UUID IdeaLearn, `sourceCode`, jumlah item, dan SHA-256 setiap berkas sumber lengkap.

`LICENSE-CONTENT.md` secara eksplisit mencakup soal, pilihan jawaban, kunci, dan pembahasan serta menyatakan bahwa soal merupakan buatan kontributor, bukan soal asli instansi. Kelayakan reuse di sini didasarkan pada pernyataan lisensi tersebut; ini bukan audit hukum atas chain-of-title atau jaminan kebenaran seluruh konten.

### Perubahan oleh IdeaLearn

1. Memilih 18 item dari 112 item CPNS pada berkas sumber; item lain **tidak diimpor dan belum direview**.
2. Menambahkan UUID, posisi, dan label kesulitan editorial.
3. Memutar urutan opsi dengan pola tetap agar posisi kunci tidak mudah ditebak. Teks prompt, teks opsi, kunci semantik, pembahasan, dan bobot opsi yang dipakai dipertahankan; indeks kunci disesuaikan dengan rotasi.
4. Mengemas item ke dalam tryout server-side IdeaLearn dengan atribusi pada katalog, bank soal, exam, hasil, dan halaman Visi & Misi.
5. Menampilkan `sourceCode` pada bank soal dan review setelah submit, tetapi tidak mengirimkannya pada payload exam agar tidak mempermudah pencarian kunci sumber sebelum submit. Atribusi dan tautan lisensi tetap disertakan saat exam.

### Pemetaan item

Prefiks UUID soal adalah `30000000-0000-4000-8000-`.

| Suffix UUID | Kode sumber | Berkas sumber |
| --- | --- | --- |
| `000000000042` | `twk-001` | `cpns-twk.json` |
| `000000000043` | `twk-002` | `cpns-twk.json` |
| `000000000044` | `twk-005` | `cpns-twk.json` |
| `000000000045` | `twk-006` | `cpns-twk.json` |
| `000000000046` | `twk-014` | `cpns-twk.json` |
| `000000000047` | `twk-018` | `cpns-twk.json` |
| `000000000048` | `tiu-022` | `cpns-tiu.json` |
| `000000000049` | `tiu-012` | `cpns-tiu.json` |
| `000000000050` | `tiu-013` | `cpns-tiu.json` |
| `000000000051` | `tiu-016` | `cpns-tiu.json` |
| `000000000052` | `tiu-035` | `cpns-tiu.json` |
| `000000000053` | `tiu-036` | `cpns-tiu.json` |
| `000000000054` | `tkp-017` | `cpns-tkp.json` |
| `000000000055` | `tkp-024` | `cpns-tkp.json` |
| `000000000056` | `tkp-025` | `cpns-tkp.json` |
| `000000000057` | `tkp-027` | `cpns-tkp.json` |
| `000000000058` | `tkp-036` | `cpns-tkp.json` |
| `000000000059` | `tkp-038` | `cpns-tkp.json` |

### Hasil review editorial internal

- **Konsistensi adaptasi:** `npm run seed:generate` membandingkan seluruh 18 item dengan snapshot lokal. Generator gagal jika UUID/`sourceCode`, prompt, himpunan opsi, kunci semantik, pembahasan, atau bobot setelah rotasi menyimpang. Seluruh item yang ada di snapshot juga wajib diimpor tepat satu kali.
- **TWK (`twk-001/002/005/006/014/018`):** keenam kunci diperiksa ulang untuk ketua BPUPKI, pidato 1 Juni 1945, kitab *Sutasoma*, lambang sila ketiga, kewenangan MK menguji undang-undang terhadap UUD 1945, dan tanggal berdirinya Budi Utomo. Sumber pembanding antara lain [Museum Perumusan Naskah Proklamasi](https://kebudayaan.kemdikbud.go.id/mpnp/sejarah-hari-ini-lahirnya-pancasila/) dan [Museum Benteng Vredeburg](https://kebudayaan.kemdikbud.go.id/Vredeburg/sekilas-sejarah-kebangkitan-nasional-oleh-yustina-hastrini-nurwanti-balai-pelestarian-nilai-budaya-yogyakarta/).
- **TIU:** deret angka/huruf, diskon bertingkat, sudut jarum jam pukul 03.30 (75°), ide pokok, dan penarikan kesimpulan dihitung/dianalisis ulang. Item awal `tiu-001` **dikeluarkan** karena menyamakan “eksplisit” dengan “tersurat”; [entri KBBI “eksplisit”](https://kbbi.kemdikbud.go.id/entri/eksplisit) mendefinisikannya sebagai terus terang dan gamblang. UUID `...0048` kini memakai `tiu-022` (diskon beruntun, kunci Rp144.000), bukan menyembunyikan koreksi dengan mengubah kunci sumber.
- **TKP (`tkp-017/024/025/027/036/038`):** keenam item diperiksa untuk kewajaran respons dan satu opsi bernilai maksimum unik. Generator memverifikasi bahwa bobot mengikuti rotasi opsi dan `correctOption` menunjuk satu-satunya nilai maksimum. Penilaian TKP tetap editorial/subjektif untuk latihan, bukan bobot resmi atau penilaian psikologis.

Review ini **bukan validasi subject-matter expert**, audit hukum, atau jaminan bahwa seluruh item sumber benar. Item di luar 18 yang dikurasi belum direview.

## Dokumen acuan yang diperiksa langsung

| Jalur | Dokumen dan URL | Hal yang dikonfirmasi pada 18 Desember 2026 |
| --- | --- | --- |
| SKD CPNS | [Kepmen PANRB 674/2026](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf) | 110 soal/100 menit; TWK 30, TIU 35, TKP 45; maksimum 550; TWK/TIU benar 5; TKP 1–5; ambang kebutuhan umum 65/80/166. Ketentuan disabilitas sensorik netra dan kebutuhan khusus berbeda. |
| SKD Sekolah Kedinasan | [Kepmen PANRB 406/2026](https://data-jdih.menpan.go.id/dokumen/2026kepmenpanrb406.pdf) | 110 soal/100 menit; TWK 30, TIU 35, TKP 45; maksimum 550; ambang umum 65/80/156. Afirmasi memiliki ketentuan tersendiri. |
| SNBT 2026 | [Paparan Informasi SNPMB 2026](https://files.snpmb.id/web2026/Paparan%20Informasi%20SNPMB%202026%20untuk%20Peluncuran.pdf) dan [Framework UTBK](https://snpmb.id/fr/) | Tujuh subtes, total 160 butir dan 195 menit: PU 30, PPU 20, PBM 20, PK 20, Literasi dalam Bahasa Indonesia 30, Literasi dalam Bahasa Inggris 20, Penalaran Matematika 20. Paket IdeaLearn 2026 hanya memuat sampel tiga subtes. |
| SNBT 2027 | [Informasi SNPMB 2027](https://files.snpmb.id/web2027/Informasi%20SNPMB%202027.pdf) dan [siaran pers peluncuran](https://files.snpmb.id/web2027/Sipers%20Peluncuran%20SNPMB%20Tahun%202027.pdf) | Total 160 butir/195 menit; perubahan nama menjadi “Literasi Ilmu Pengetahuan”; subtes lain tidak berubah menurut siaran pers 15 Desember 2026. |

Dokumen resmi dipakai sebagai acuan struktur dan tautan belajar, **bukan sebagai izin menyalin naskah soal**. Tahun pada paket menunjukkan kerangka acuan, bukan klaim bahwa soal original/eksternal berasal dari ujian tahun tersebut.

## Audit tautan belajar pada 18 Desember 2026

- Halaman Detik, Tribunnews, dan CNN Indonesia berlabel 2025 dapat dibuka; judulnya sesuai, tetapi seluruh kunci tidak divalidasi IdeaLearn. Ketiganya tetap **reference-only**, bukan sumber impor.
- Artikel Kompas 23 Juli 2025 dapat dibuka tetapi sudah masuk arsip berbayar. Kartu belajar sekarang menyatakan status tersebut.
- SimulasiCAT.ID dapat dibuka, tetapi memuat angka konteks 2025 (termasuk ambang TKP 165) dan cacat redaksional. Kartu sekarang melarang penggunaan sebagai acuan 2026; tidak ada kontennya yang disalin.
- Domain CAT BKN dikonfirmasi melalui [artikel BKN 15 Desember 2026](https://www.bkn.go.id/bkn-tegaskan-tidak-ada-bimbel-cpns-yang-terkait-dengan-bkn-jangan-percaya-janji-kelulusan/). Pengambilan langsung halaman simulasi CAT dan simulasi BPPP sebelumnya gagal, sehingga ketersediaan langsung keduanya **tidak diklaim terverifikasi**.
- Tautan boleh berubah atau hilang setelah tanggal pemeriksaan. Status dapat dibuka bukan berarti konten akurat, resmi, atau boleh direproduksi.

## Konten yang tidak diimpor

- Artikel media, unggahan platform, dan repositori tanpa izin konten yang jelas hanya dapat ditautkan dengan status “lisensi reuse tidak diverifikasi”; kontennya tidak disalin.
- Lisensi MIT untuk kode tidak otomatis diperlakukan sebagai izin eksplisit untuk seluruh aset/soal pihak ketiga.
- Repositori dengan klaim jumlah besar atau soal hasil generator tidak diimpor hanya berdasarkan klaim tersebut.
- Sampai tanggal pemeriksaan, belum ada soal eksternal SNBT atau Sekolah Kedinasan yang diimpor karena belum ditemukan izin reuse setara. Soal original pada jalur tersebut tetap berlabel original dan memerlukan review editorial.
- Tautan resmi CAT BKN dan simulasi SNPMB/BPPP adalah tujuan belajar eksternal; ketersediaan dan syarat penggunaan dapat berubah.
