# SNBT Prep

Aplikasi latihan SNBT full-stack dengan React, TypeScript, Express, dan Supabase PostgreSQL. Verifikasi token, attempt, penyimpanan jawaban, batas waktu, scoring, hasil, dan riwayat diproses oleh server—bukan oleh JavaScript di browser.

> **Status:** implementasi dan pengujian lokal/development sudah berjalan. Migration dan alur hosted Supabase **belum dijalankan terhadap project Supabase sungguhan**, sehingga rilis produksi masih memerlukan validasi staging. Soal yang disertakan adalah soal original untuk development, bukan soal resmi SNBT. Skor berupa persentase jawaban benar, bukan skor resmi SNBT/IRT.

## Fitur

- Registrasi/login dengan cookie `HttpOnly`, refresh token rotation, logout, protected route, dan redirect kembali ke tujuan setelah login.
- Dashboard progres, katalog try out, verifikasi token, pilihan subtes, exam dengan timer server, auto-submit, simpan ulang saat jaringan gagal, dan antrean save per soal.
- Scoring serta kunci/pembahasan hanya setelah submit; hasil dan riwayat dapat dibuka dari sesi browser lain.
- Bank soal dengan pencarian, filter, dan pagination tanpa membocorkan kunci jawaban.
- Navigasi 20 prodi dengan sumber dan tanggal data, pilihan 1/2 yang disimpan lokal di browser.
- Layout responsif, drawer mobile dengan focus trap/Escape/restorasi fokus, skip link, reduced motion, serta mode terang/gelap.
- Helmet/CSP, validasi input, origin/JSON guard, rate limit, error boundary, dan monitoring Sentry opsional.

## Stack

- **Frontend:** React 19, React Router, Vite, TypeScript, Tailwind CSS 4, Lucide, Lexend yang di-bundle lokal.
- **Backend:** Node.js 22, Express 5, Zod, cookie session, driver data/auth yang dapat diganti.
- **Data:** driver memory untuk development; Supabase Auth + PostgreSQL/RPC/RLS untuk production.
- **Kualitas:** Vitest, Supertest, PGlite, Playwright, axe-core, ESLint, Lighthouse CI, GitHub Actions.

## Menjalankan development

Prasyarat: Node.js **22.12 atau lebih baru** dan npm. Versi yang digunakan saat verifikasi adalah Node 22.22.3.

```bash
npm ci
npm run dev
```

Buka `http://localhost:3000`. Vite melayani frontend pada port 3000 dan meneruskan `/api` ke Express pada port 3001. Keduanya bind ke `0.0.0.0`.

Akun dan dataset development:

| Keperluan | Nilai |
| --- | --- |
| Email | `siswa@example.test` |
| Password | `Belajar123!` |
| Token try out | `SNBT-SEED-2026` |
| Tryout ID | `10000000-0000-4000-8000-000000000001` |
| Subtes ID pertama | `20000000-0000-4000-8000-000000000001` |

`npm run dev` sengaja memakai `DATA_DRIVER=memory`, `ALLOW_DEV_AUTH=true`, dan `ALLOW_DEMO_MODE=false`. Tidak ada bypass token/demo. Data memory, pengguna yang baru didaftarkan, attempt, dan pemakaian token kembali ke seed ketika server direstart. Jangan gunakan kredensial/token development ini di production.

## Script utama

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Vite + API memory dengan watch/reload. |
| `npm run lint` | ESLint untuk client, server, script, dan test. |
| `npm run typecheck` | Typecheck tsconfig client dan server. |
| `npm test` | Unit/integration test, kontrak driver, migration SQL, dan RLS pada PGlite. |
| `npm run build` | Typecheck, build Vite, dan bundle server ke `dist-server/`. |
| `npm run preview` | Menjalankan **hasil build** dengan Vite preview + API memory development; wajib `npm run build` dahulu. |
| `npm start` | Menjalankan server production dari `dist-server/`; memerlukan konfigurasi Supabase dan menyajikan `dist/` sama-origin. |
| `npm run test:e2e` | 14 skenario Playwright; otomatis memulai `npm run dev` bila tidak ada `PLAYWRIGHT_BASE_URL`. |
| `npm run test:a11y` | Audit axe pada halaman utama, exam/result, drawer, dan mode gelap. |
| `npm run lighthouse` | Lighthouse CI terhadap `http://127.0.0.1:3000/login` yang sedang berjalan. |
| `npm run seed:generate` | Menghasilkan ulang seed SQL dari `supabase/seed/seed-data.json`. |
| `npm run check` | Lint + typecheck + unit/integration test. |

Untuk E2E terhadap server yang sudah berjalan:

```bash
npm run build
npm run preview
# Pada terminal lain:
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
npm run lighthouse
```

Secara default Playwright mengunduh browser dengan `npx playwright install chromium`. Lokasi browser kustom dapat diberikan melalui `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; Lighthouse menerima `CHROME_PATH`.

Suite E2E memakai dataset seed dan membuat attempt sungguhan. Restart API memory sebelum run baru jika kuota token development habis atau rate limit development tercapai. Untuk staging persistent, gunakan token khusus testing dengan kuota yang cukup dan perhatikan rate limit per IP.

## Struktur penting

```text
src/                     React, route, context, halaman, dan API client
server/
  routes/                Endpoint auth dan attempt/catalog
  drivers/               Kontrak serta implementasi memory/Supabase
  data/majors.json       Dataset navigasi prodi beserta metadata sumber
shared/                  Tipe dan validasi yang dipakai client/server
supabase/migrations/     Schema, RLS, RPC, dan seed development
supabase/seed/           Sumber seed original untuk development
tests/unit/              API, auth, data, konfigurasi, SQL/RLS PGlite
tests/e2e/               Alur browser dan audit aksesibilitas
public/                  robots.txt dan inisialisasi tema tanpa inline script
.github/workflows/       CI verification
```

## Keamanan dan integritas exam

- Token mentah tidak disimpan di migration/database; backend mengirim SHA-256 token ke RPC. Seed development tetap berisi token mentah agar preview dapat login, sehingga token tersebut harus diganti untuk environment bersama/production.
- Browser hanya menerima prompt dan opsi saat exam. `correctOption`, `solutionSteps`, dan tip baru dikembalikan setelah attempt berstatus submitted.
- `started_at`/`ends_at` ditentukan server/database. Timer browser hanya tampilan; mengubah jam perangkat tidak memperpanjang attempt.
- Save dan submit memeriksa kepemilikan attempt. RPC memakai row lock untuk serialisasi save/submit dan konsumsi token.
- Submit pada client menunggu antrean save dan memblokir pengiriman jika ada jawaban yang belum dikonfirmasi. Kedaluwarsa server tetap ditegakkan saat save; result dapat finalize attempt yang sudah habis.
- RLS diaktifkan pada seluruh tabel. Client Supabase memakai JWT pengguna, bukan `service_role`; fungsi `security definer` memiliki `search_path` terkunci dan grant execute dibatasi.
- Cookie memakai `HttpOnly` dan `SameSite=Lax`; production wajib `Secure` dan menolak override SameSite. Development/Arena preview memakai `SameSite=None; Secure` agar sesi tetap terkirim ketika preview ditampilkan dalam iframe lintas-situs. Origin/JSON guard tetap aktif untuk melindungi endpoint mutasi.
- Rate limit production: login/register 20 per 15 menit, session/refresh 60 per 15 menit, serta verify/start attempt 40 per 15 menit per IP. Development/preview memakai batas 100/300/200 agar E2E tidak mengunci pengguna preview; limiter juga dibuat per instance aplikasi. Deployment production harus berada di belakang satu reverse proxy tepercaya sesuai konfigurasi `trust proxy`.

## Menyiapkan Supabase

Belum ada project hosted yang diuji dalam repository ini. Langkah berikut adalah prosedur deployment, bukan klaim bahwa langkah tersebut sudah dijalankan.

1. Buat project Supabase dan aktifkan provider **Email/Password**. Jika registrasi harus langsung menghasilkan sesi, nonaktifkan konfirmasi email pada staging/development; atau biarkan aktif dan selesaikan konfirmasi melalui email.
2. Jalankan migration berurutan melalui SQL Editor atau Supabase CLI yang sudah di-link:
   - `supabase/migrations/20261218000100_initial_schema.sql`
   - `supabase/migrations/20261218000200_rpc.sql`
   - `supabase/migrations/20261218000300_seed.sql` **hanya untuk development/staging seed**.
3. Untuk environment bersama/production, jangan memakai token seed yang diketahui publik. Buat token acak baru, simpan hanya hash SHA-256-nya pada `access_tokens`, dan berikan token mentah melalui kanal yang aman. Review/soal juga harus diganti atau divalidasi oleh subject-matter expert.
4. Salin `.env.example` menjadi `.env`, isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`/publishable key, lalu set:

   ```dotenv
   NODE_ENV=production
   DATA_DRIVER=supabase
   ALLOW_DEMO_MODE=false
   ALLOW_DEV_AUTH=false
   CLIENT_URL=https://app.example.com
   ```

   `CLIENT_URL` adalah origin publik tanpa trailing slash. Jangan menaruh `service_role` key di frontend, repository, atau environment client. Backend saat ini tidak memerlukan service role karena operasi data memakai JWT pengguna dan RPC/RLS.
5. Jalankan `npm run build && npm start`. Server production menyajikan API dan `dist/` pada port yang sama. Arahkan reverse proxy HTTPS ke port tersebut dan pastikan hanya satu proxy tepercaya yang meneruskan header forwarding.
6. Jalankan migration dan seluruh alur terhadap staging sebelum production: registrasi/konfirmasi email, login, refresh/replay token, token attempt, save serentak, kedaluwarsa, submit, result, riwayat, logout, serta verifikasi RLS dengan dua pengguna.

### Variabel environment

| Variabel | Keterangan |
| --- | --- |
| `DATA_DRIVER` | `memory` atau `supabase`; production wajib `supabase`. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Wajib untuk driver Supabase. |
| `PORT` | Port HTTP server; default `3001`. |
| `CLIENT_URL` | Origin publik untuk redirect email dan origin guard. |
| `ALLOW_DEMO_MODE` | Selalu `false`; nilai `true` ditolak karena bypass telah dihapus. |
| `ALLOW_DEV_AUTH` | Hanya untuk login/register driver memory development; wajib `false` di production. |
| `DEV_USER_EMAIL`, `DEV_USER_PASSWORD` | Opsional untuk mengoverride akun seed memory. |
| `SENTRY_DSN` | Monitoring server opsional. |
| `VITE_SENTRY_DSN` | Monitoring browser opsional; harus tersedia sebelum `npm run build`. |
| `COOKIE_SECURE`, `COOKIE_SAME_SITE` | Override khusus preview iframe; `none` wajib `Secure` dan keduanya dibatasi agar production tetap `Secure` + `Lax`. |

## Verifikasi dan CI

Checkpoint lokal terbaru:

- **37 unit/integration test lulus**, termasuk kontrak SQL/RLS pada PGlite, rotation/replay refresh token, batas rate limit, dan keamanan konfigurasi cookie.
- **14 Playwright test lulus** pada production build dengan driver memory: alur lengkap, sesi kedua, token invalid, network retry, rapid-save, auto-submit timer, redirect, refresh cookie, katalog, mobile keyboard, axe light/dark, serta sesi protected dalam iframe lintas-situs.
- `npm run lint`, `npm run typecheck`, dan `npm run build` lulus.
- Lighthouse CI terbaru pada `/login` production preview mencatat **performance 0.99, accessibility 1.0, best-practices 1.0, dan SEO 1.0**. Threshold yang diaktifkan adalah performance/accessibility/best-practices minimal 0.8/0.9/0.9. Report disimpan di `lighthouse-report/` dan tidak di-commit.
- Server production berbundel lulus smoke anonim untuk SPA fallback, file statis, header Helmet/CSP, dan tema gelap tanpa inline script atau console error. Pemeriksaan ini memakai konfigurasi placeholder dan tidak melakukan migrasi/login hosted Supabase.

PGlite dan driver memory **bukan bukti kompatibilitas hosted Supabase**. Audit axe juga bukan pengganti pengujian screen reader, seluruh kombinasi browser, atau review visual manual. Lighthouse hanya mengukur URL yang dikonfigurasi, bukan seluruh halaman authenticated.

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
npm run test:e2e
```

Jangan menjalankan suite yang membuat attempt terhadap production atau memakai token siswa sungguhan.

## Sumber data dan batasan

- Dataset navigasi berisi 10 prodi akademik dan 10 prodi vokasi dengan peminat terbanyak dari [Konferensi Pers Hasil SNBT 2026 SNPMB](https://files.snpmb.id/web2026/Paparan%20Konferensi%20Pers%20Hasil%20SNBT%202026.pdf), bertanggal 25 Mei 2026. Ini bukan seluruh prodi Indonesia dan bukan passing grade/daya tampung.
- Pilihan 1/2 dan preferensi tema disimpan di `localStorage`; attempt/riwayat disimpan di server/database.
- Soal seed berjumlah 9 soal pada 3 subtes dan bukan soal resmi. Skor latihan bukan prediksi kelulusan atau skor IRT.
- Belum ada migration remote/hosted Supabase test, backup dan kebijakan retensi operasional, audit subject-matter expert, load test, atau deployment production yang diverifikasi.
