# IdeaLearn

Aplikasi belajar mandiri untuk **SKD CPNS, SKD Sekolah Kedinasan, dan SNBT**, dibangun dengan React, TypeScript, Express, dan Supabase PostgreSQL. Verifikasi token, attempt, penyimpanan jawaban, batas waktu, scoring, hasil, dan riwayat diproses oleh server—bukan oleh JavaScript di browser.

> **Status:** implementasi lokal/development serta migration, seed, RPC, dan RLS hosted IdeaLearn sudah diverifikasi melalui connector Supabase. Login Auth HTTP, API backend/PostgREST, dan E2E browser terhadap hosted masih memerlukan validasi dari environment dengan akses jaringan ke Supabase. Seluruh soal adalah materi latihan, bukan naskah resmi atau bocoran. Skor berupa poin mentah dan persentase latihan, bukan skor resmi CAT/UTBK, IRT, passing grade, atau prediksi kelulusan.

## Dataset dan jalur belajar

Seed saat ini memuat **5 tryout, 19 subtes, 59 soal, dan 18 materi belajar**:

| Paket | Jalur/tahun | Soal | Sifat konten |
| --- | --- | ---: | --- |
| Fondasi | SNBT 2026 | 9 | Original IdeaLearn; sampel 3 dari 7 subtes resmi |
| Paket Singkat | SKD CPNS 2026 | 9 | Original IdeaLearn |
| Paket Singkat | SKD Sekolah Kedinasan 2026 | 9 | Original IdeaLearn |
| Tujuh Subtes | SNBT 2027 | 14 | Original IdeaLearn; dua soal per subtes |
| Kurasi Eksternal CC BY | SKD CPNS 2026 | 18 | GodzillaCupu dan kontributor, CC BY 4.0 |

Totalnya adalah **41 soal original + 18 soal eksternal berlisensi**. Filter CPNS menghasilkan 27 soal. Tahun pada paket menunjukkan kerangka acuan, bukan klaim bahwa soal berasal dari ujian tahun tersebut. Jumlah soal/timer paket selalu dibedakan dari struktur resmi penuh.

Metadata resmi yang dipakai antara lain:

- **CPNS 2026:** Kepmen PANRB 674/2026—110 soal/100 menit; TWK 30, TIU 35, TKP 45; maksimum 550; ambang kebutuhan umum 65/80/166, dengan ketentuan khusus yang berbeda.
- **Sekolah Kedinasan 2026:** Kepmen PANRB 406/2026—struktur dan bobot yang sama; ambang umum 65/80/156, dengan ketentuan afirmasi tersendiri.
- **SNBT 2026 dan 2027:** tujuh subtes, 160 butir/195 menit. Tahun 2026 memakai “Literasi dalam Bahasa Indonesia”; informasi 2027 mengganti istilah tersebut menjadi “Literasi Ilmu Pengetahuan”. Nama dan angka tidak dicampur antar-tahun.

Dokumen resmi menjadi acuan struktur dan tautan belajar, **bukan izin menyalin naskah soal**. Ringkasan paket latihan tidak boleh ditafsirkan sebagai simulasi lengkap atau alat penghitung kelulusan.

## Fitur

- Registrasi/login dengan cookie `HttpOnly`, refresh token rotation, logout, protected route, dan redirect kembali ke tujuan setelah login.
- Katalog multi-track dengan filter jalur/tahun; bank soal dengan pencarian, filter, dan pagination tanpa kunci/bobot/pembahasan.
- Belajar Mandiri dengan kurasi sumber resmi/reference-only, catatan lisensi, dan checklist progres per pengguna.
- Verifikasi token, pilihan subtes, exam dengan timer server, auto-submit, simpan ulang saat jaringan gagal, dan antrean save per soal.
- Scoring binary dan weighted TKP; kunci, bobot, pembahasan, serta `sourceCode` baru diberikan pada review setelah submit.
- Atribusi sumber pada katalog, bank soal, exam, hasil, Belajar Mandiri, dan Visi & Misi. Soal original dan eksternal tidak diberi label yang sama.
- Hasil dan riwayat dapat dibuka dari sesi browser lain; dashboard memisahkan jumlah attempt per jalur.
- Navigasi 20 prodi dengan sumber/tanggal data serta pilihan 1/2 yang disimpan lokal di browser.
- Layout responsif, drawer mobile dengan focus trap/Escape/restorasi fokus, skip link, reduced motion, serta mode terang/gelap.
- Helmet/CSP, validasi input, origin/JSON guard, rate limit, error boundary, dan monitoring Sentry opsional.

## Stack

- **Frontend:** React 19, React Router, Vite, TypeScript, Tailwind CSS 4, Lucide, Lexend yang di-bundle lokal.
- **Backend:** Node.js 22, Express 5, Zod, cookie session, driver data/auth yang dapat diganti; `@supabase/server/core` untuk verifikasi JWT/JWKS dan client RPC user-scoped pada mode publishable key.
- **Data:** driver memory untuk development; Supabase Auth + PostgreSQL/RPC/RLS untuk production.
- **Kualitas:** Vitest, Supertest, PGlite, Playwright, axe-core, ESLint, Lighthouse CI, GitHub Actions.

## Menjalankan development

Prasyarat: Node.js **22.12 atau lebih baru** dan npm.

```bash
npm ci
npm run dev
```

Buka `http://localhost:3000`. Vite melayani frontend pada port 3000 dan meneruskan `/api` ke Express pada port 3001. Keduanya bind ke `0.0.0.0` dan mengizinkan host preview.

Akun development: `siswa@example.test` / `Belajar123!`.

| Paket | Tryout ID | Token development |
| --- | --- | --- |
| SNBT 2026 | `10000000-0000-4000-8000-000000000001` | `SNBT-SEED-2026` |
| CPNS original | `10000000-0000-4000-8000-000000000002` | `CPNS-SEED-2026` |
| Kedinasan original | `10000000-0000-4000-8000-000000000003` | `KEDINASAN-SEED-2026` |
| SNBT 2027 | `10000000-0000-4000-8000-000000000004` | `SNBT-SEED-2027` |
| CPNS eksternal CC BY | `10000000-0000-4000-8000-000000000005` | `CPNS-CCBY-SEED-2026` |

Subtes TKP paket eksternal memakai ID `20000000-0000-4000-8000-000000000019`.

`npm run dev` sengaja memakai `DATA_DRIVER=memory`, `ALLOW_DEV_AUTH=true`, dan `ALLOW_DEMO_MODE=false`. Tidak ada bypass token/demo. Data memory, pengguna baru, attempt, dan pemakaian token kembali ke seed ketika server direstart. Jangan gunakan kredensial/token development ini di production.

## Script utama

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Vite + API memory dengan watch/reload. |
| `npm run lint` | ESLint untuk client, server, script, dan test. |
| `npm run typecheck` | Typecheck tsconfig client dan server. |
| `npm test` | Unit/integration, kontrak driver, provenance, migration SQL, dan RLS pada PGlite. |
| `npm run build` | Typecheck, build Vite, dan bundle server ke `dist-server/`. |
| `npm run preview` | Menjalankan **hasil build** dengan Vite preview + API memory development; wajib `npm run build` dahulu. |
| `npm start` | Server production dari `dist-server/`; memerlukan Supabase dan menyajikan `dist/` sama-origin. |
| `npm run test:e2e` | 19 skenario Playwright; otomatis memulai `npm run dev` bila tidak ada `PLAYWRIGHT_BASE_URL`. |
| `npm run test:a11y` | Audit axe pada halaman utama, belajar, Visi & Misi, exam/result, drawer, dan mode gelap. |
| `npm run lighthouse` | Lighthouse CI terhadap `http://127.0.0.1:3000/login` yang sedang berjalan. |
| `npm run seed:generate` | Memvalidasi seed/provenance lalu menghasilkan ulang seed SQL. |
| `npm run check` | Lint + typecheck + unit/integration test. |

Untuk E2E terhadap hasil build yang sudah berjalan:

```bash
npm run build
npm run preview
# Terminal lain:
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
npm run lighthouse
```

Lokasi browser kustom dapat diberikan melalui `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; Lighthouse menerima `CHROME_PATH`. Suite E2E membuat attempt sungguhan. Restart API memory sebelum run baru jika kuota token development habis atau rate limit tercapai. Jangan menjalankan suite pembuat attempt terhadap production atau token siswa sungguhan.

## Provenance, lisensi, dan batas review

Paket eksternal menggunakan konten **© 2026 GodzillaCupu dan kontributor** pada commit `01459b43626a3cc93b81797253c4f0685a2c4334`, berlisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). IdeaLearn memilih 18 item, menambahkan UUID/posisi/kesulitan, dan memutar opsi; prompt, opsi, kunci semantik, pembahasan, dan bobot dipertahankan.

- [`ATTRIBUTION.md`](ATTRIBUTION.md) mencatat atribusi, pemetaan item, perubahan, dokumen acuan, hasil review, dan audit tautan per **18 Desember 2026**.
- [`supabase/seed/provenance/godzilla-cupu-01459b43/`](supabase/seed/provenance/godzilla-cupu-01459b43/) menyimpan salinan `LICENSE-CONTENT.md` serta `selected-source.json` berisi 18 item asli, UUID, `sourceCode`, dan SHA-256 berkas sumber.
- `npm run seed:generate` gagal jika item menyimpang dari snapshot, bobot tidak mengikuti rotasi, maksimum TKP tidak unik, atau atribusi/lisensi tidak sesuai.
- Review mengganti `tiu-001` karena kunci kosakatanya meragukan dengan `tiu-022` yang objektif. Item di luar 18 yang dikurasi belum direview.
- Artikel/platform tanpa izin reuse hanya ditautkan. Akses publik, label “original”, atau lisensi MIT untuk kode tidak otomatis menjadi izin menyalin soal/gambar/pembahasan.
- `sourceCode` tersedia pada bank soal dan review setelah submit, tetapi **tidak dikirim pada payload exam** agar tidak mempermudah pencarian kunci sumber sebelum submit. Atribusi CC BY tetap ditampilkan saat exam.

Review editorial internal bukan validasi subject-matter expert, audit hukum, atau jaminan seluruh konten sumber benar. Bobot TKP bersifat latihan dan bukan ketentuan resmi.

## Struktur penting

```text
src/                     React, route, context, halaman, dan API client
server/
  routes/                Endpoint auth, katalog, attempt, materi, dan progres
  drivers/               Kontrak serta implementasi memory/Supabase
  supabase-server.ts     Adapter JWT/JWKS dan context client @supabase/server
  data/majors.json       Dataset navigasi prodi beserta metadata sumber
shared/                  Track, tipe, scoring, dan validasi client/server
supabase/migrations/     Schema, RLS, RPC, dan seed development
supabase/seed/           Seed JSON serta snapshot provenance/lisensi
tests/unit/              API, auth, data, provenance, konfigurasi, SQL/RLS PGlite
tests/e2e/               Alur browser, multi-track, iframe, dan aksesibilitas
public/                  robots.txt dan inisialisasi tema tanpa inline script
.github/workflows/       CI verification
```

## Keamanan dan integritas exam

- Token mentah tidak disimpan di migration/database; backend mengirim SHA-256 token ke RPC. Seed JSON development tetap berisi token mentah agar preview dapat berjalan, sehingga token harus diganti untuk environment bersama/production.
- Browser hanya menerima prompt dan opsi saat exam. `correctOption`, `optionScores`, `solutionSteps`, tip, dan `sourceCode` baru dikembalikan setelah attempt berstatus submitted. Bank soal juga tidak memuat kunci/bobot/pembahasan.
- `started_at`/`ends_at` ditentukan server/database. Timer browser hanya tampilan; mengubah jam perangkat tidak memperpanjang attempt.
- Save dan submit memeriksa kepemilikan attempt. RPC memakai row lock untuk serialisasi save/submit dan konsumsi token.
- Submit pada client menunggu antrean save dan memblokir pengiriman jika ada jawaban yang belum dikonfirmasi. Kedaluwarsa server tetap ditegakkan saat save; result dapat memfinalisasi attempt yang sudah habis.
- RLS diaktifkan pada seluruh tabel. Pada mode publishable key, `@supabase/server/core` memverifikasi JWT terhadap JWKS dengan audience/issuer project lalu membuat client RPC dengan JWT pengguna; mode legacy tetap memakai `auth.getUser()`. Keduanya tidak memakai `service_role`/secret key. Fungsi `security definer` memiliki `search_path` terkunci dan grant execute dibatasi.
- Cookie memakai `HttpOnly` dan `SameSite=Lax`; production wajib `Secure`. Development/Arena preview memakai `SameSite=None; Secure` agar sesi tetap terkirim dalam iframe lintas-situs. Origin/JSON guard tetap aktif.
- Rate limit production: login/register 20 per 15 menit, session/refresh 60 per 15 menit, serta verify/start attempt 40 per 15 menit per IP. Development/preview memakai batas lebih longgar agar E2E tidak terkunci. Deployment production harus berada di belakang reverse proxy tepercaya sesuai konfigurasi `trust proxy`.

## Menyiapkan Supabase

Project staging IdeaLearn telah dimigrasikan dan RPC/RLS-nya diuji melalui connector. Langkah berikut adalah prosedur untuk deployment environment lain, bukan klaim bahwa login Auth HTTP, API backend/PostgREST, atau E2E browser hosted sudah lulus.

1. Buat project Supabase dan aktifkan provider **Email/Password**. Untuk staging yang memerlukan sesi langsung, atur konfirmasi email sesuai kebijakan staging; untuk production, selesaikan alur konfirmasi dengan benar.
2. Pada **database baru**, jalankan berurutan:
   - `supabase/migrations/20261218000100_initial_schema.sql`
   - `supabase/migrations/20261218000200_rpc.sql`
   - `supabase/migrations/20261218000300_seed.sql` **hanya untuk development/staging seed**.
3. Migration tersebut menginisialisasi schema baru. Untuk database yang sudah memakai revisi lama, buat dan review migration incremental untuk kolom `license_note`, `license_url`, `source_code`, serta penggantian RPC; jangan menjalankan ulang `CREATE TABLE` atau menimpa data production dengan seed. Seed memakai `ON CONFLICT DO NOTHING`, sehingga bukan mekanisme update konten yang sudah ada.
4. Untuk environment bersama/production, jangan memakai token seed publik. Buat token acak baru, simpan hanya hash SHA-256-nya, dan berikan token mentah melalui kanal aman. Soal juga harus direview/divalidasi oleh subject-matter expert.
5. Salin `.env.example` menjadi `.env`, isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `SUPABASE_JWKS_URL`, lalu set:

   ```dotenv
   NODE_ENV=production
   DATA_DRIVER=supabase
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
   SUPABASE_JWKS_URL=https://your-project-ref.supabase.co/auth/v1/.well-known/jwks.json
   ALLOW_DEMO_MODE=false
   ALLOW_DEV_AUTH=false
   CLIENT_URL=https://app.example.com
   ```

   `CLIENT_URL` adalah origin publik tanpa trailing slash. Tanpa `SUPABASE_JWKS_URL`/`SUPABASE_JWKS`, endpoint well-known diturunkan dari `SUPABASE_URL`. `SUPABASE_JWKS` berisi JWKS inline untuk test/offline dan lebih diprioritaskan daripada URL. Mode publishable memverifikasi JWT dengan `kid`, `aud=authenticated`, `iss=<SUPABASE_URL>/auth/v1`, dan `role=authenticated`; JWT legacy HS256 tanpa `kid` ditolak. Jika publishable key tidak diisi, `SUPABASE_ANON_KEY` tetap tersedia sebagai fallback legacy dengan `auth.getUser()`.

   Login/register/refresh/logout tetap dikelola Supabase Auth dan cookie HttpOnly; `@supabase/server` dipakai untuk verifikasi JWT serta client data user-scoped, bukan untuk menggantikan siklus cookie. Jangan menaruh `service_role` atau `SUPABASE_SECRET_KEY` di frontend, repository, atau environment client. Backend endpoint pengguna tidak memerlukan secret key/admin client karena operasi data memakai JWT pengguna dan RPC/RLS.
6. Jalankan `npm run build && npm start`. Server production menyajikan API dan `dist/` pada port yang sama. Arahkan reverse proxy HTTPS ke port tersebut.
7. Sebelum production, jalankan seluruh alur terhadap staging: registrasi/konfirmasi email, login, refresh/replay token, token attempt, save serentak, kedaluwarsa, submit, result, riwayat, logout, atribusi/lisensi, serta RLS dengan dua pengguna.

### Variabel environment

| Variabel | Keterangan |
| --- | --- |
| `DATA_DRIVER` | `memory` atau `supabase`; production wajib `supabase`. |
| `SUPABASE_URL` | URL project; wajib untuk driver Supabase dan penurunan issuer/JWKS. |
| `SUPABASE_PUBLISHABLE_KEY` | Key format `sb_publishable_...`; mengaktifkan verifikasi JWKS dan `createContextClient` dari `@supabase/server`. |
| `SUPABASE_JWKS_URL` | Endpoint JWKS HTTPS (HTTP hanya untuk loopback); opsional karena dapat diturunkan dari `SUPABASE_URL`. |
| `SUPABASE_JWKS` | JWKS inline untuk test/offline; opsional dan lebih diprioritaskan daripada `SUPABASE_JWKS_URL`. |
| `SUPABASE_ANON_KEY` | Fallback legacy hanya bila publishable key tidak diisi; salah satu key tetap wajib bersama `SUPABASE_URL`. |
| `PORT` | Port HTTP server; default `3001`. |
| `CLIENT_URL` | Origin publik untuk redirect email dan origin guard. |
| `ALLOW_DEMO_MODE` | Selalu `false`; nilai `true` ditolak karena bypass telah dihapus. |
| `ALLOW_DEV_AUTH` | Hanya untuk login/register memory development; wajib `false` di production. |
| `DEV_USER_EMAIL`, `DEV_USER_PASSWORD` | Opsional untuk mengoverride akun seed memory. |
| `SENTRY_DSN`, `VITE_SENTRY_DSN` | Monitoring server/browser opsional; variabel Vite harus ada sebelum build. |
| `COOKIE_SECURE`, `COOKIE_SAME_SITE` | Override terbatas untuk preview iframe; production tetap `Secure` + `Lax`. |

## Verifikasi terbaru

Checkpoint pada refresh ini:

- `npm install @supabase/server@1.10.0`: **643 paket**, audit **0 vulnerability**; `npm ls --depth=0` bersih.
- `npm run seed:generate`: **5 tryout, 19 subtes, 59 soal, 18 materi**; seluruh 18 item eksternal cocok dengan snapshot.
- `npm run lint` dan `npm run typecheck`: lulus setelah integrasi `@supabase/server`.
- `npm test`: **60/60 test dalam 9 file**. Sembilan test integrasi server memakai RSA/JWKS sintetis dan mock fetch, termasuk login–cookie–RPC–refresh–logout serta register konfirmasi email melalui router Express.
- `npm run build`: build Vite dan bundle server lulus; `git diff --check` bersih.
- Konfigurasi attachment dimuat secara transient untuk `loadConfig`/`createServices`: publishable key dan JWKS URL diterima, sedangkan secret key tidak disalin ke konfigurasi aplikasi. Tidak ada nilai kredensial yang dicetak atau ditulis ke repository; pemeriksaan ini tidak melakukan request jaringan.
- Baseline **sebelum** integrasi `@supabase/server`: Playwright production preview memory **19/19 lulus**, termasuk alur CC BY 30/30, sesi lintas browser, retry jaringan, timer, filter/pagination, iframe, dan axe. Percobaan ulang setelah integrasi belum menjalankan skenario karena Chromium tidak tersedia dan unduhan dari `cdn.playwright.dev` gagal TLS; ini bukan hasil 19/19 pada revisi terbaru.
- Smoke HTTP/API memory pada baseline sebelumnya memverifikasi SPA fallback, asset statis, CSP/nosniff, login bercookie, katalog, resource CPNS, dan metadata lisensi.

PGlite, driver memory, JWKS sintetis, dan mock Auth/PostgREST **bukan bukti kompatibilitas hosted Supabase**. Kompatibilitas JWT project sungguhan dengan JWKS/`kid`, login Auth HTTP, PostgREST/backend HTTP, dan E2E hosted masih harus diverifikasi. Audit axe bukan pengganti screen reader, seluruh kombinasi browser, atau review visual manual. Lighthouse tidak dijalankan ulang pada checkpoint ini; jalankan sesuai URL staging yang ingin diukur.

GitHub Actions (`.github/workflows/ci.yml`) menjalankan `npm ci`, lint, typecheck, unit/SQL test, build, instalasi Chromium, seluruh E2E, dan Lighthouse terhadap production preview. Report browser/Lighthouse diunggah sebagai artifact selama 7 hari.

### Menjalankan E2E terhadap staging Supabase

Suite mengharapkan dataset seed yang sama. Sediakan pengguna staging dan token yang valid, lalu override fixture tanpa mengubah source:

```bash
PLAYWRIGHT_BASE_URL=https://staging.example.com \
PLAYWRIGHT_USER_EMAIL='staging-user@example.com' \
PLAYWRIGHT_USER_PASSWORD='password-staging' \
PLAYWRIGHT_SEED_TOKEN='token-staging' \
PLAYWRIGHT_TRYOUT_ID='10000000-0000-4000-8000-000000000001' \
PLAYWRIGHT_SUBTEST_ID='20000000-0000-4000-8000-000000000001' \
PLAYWRIGHT_CPNS_SEED_TOKEN='token-cpns-staging' \
PLAYWRIGHT_EXTERNAL_CPNS_SEED_TOKEN='token-ccby-staging' \
npm run test:e2e
```

Suite multi-track juga memakai token CPNS original dan CC BY. Override keduanya seperti contoh di atas; ID tryout CPNS/eksternal dapat dioverride dengan `PLAYWRIGHT_CPNS_TRYOUT_ID` dan `PLAYWRIGHT_EXTERNAL_CPNS_TRYOUT_ID`.

## Sumber data dan batasan

- Dataset navigasi berisi 10 prodi akademik dan 10 prodi vokasi dari [Konferensi Pers Hasil SNBT 2026 SNPMB](https://files.snpmb.id/web2026/Paparan%20Konferensi%20Pers%20Hasil%20SNBT%202026.pdf), bertanggal 25 Mei 2026. Ini bukan seluruh prodi Indonesia dan bukan passing grade/daya tampung.
- Pilihan 1/2 dan preferensi tema disimpan di `localStorage`; attempt/riwayat/progres belajar disimpan di server/database.
- Migration/RPC/RLS hosted IdeaLearn sudah diuji melalui connector, tetapi login Auth HTTP, API backend/PostgREST, dan E2E browser hosted belum diverifikasi karena keterbatasan akses jaringan sandbox. Backup dan kebijakan retensi operasional, audit subject-matter expert, load test, serta deployment production juga belum diverifikasi.
- Ketersediaan tautan eksternal dan ketentuan resmi dapat berubah setelah tanggal pemeriksaan. Selalu periksa pengumuman terbaru BKN, KemenPANRB, instansi kedinasan, dan SNPMB.
