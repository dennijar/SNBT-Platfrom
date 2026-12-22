import { expect, test } from '@playwright/test';
import { acceptDialogs, expectNoAxeViolations, login } from './helpers';

const CPNS_TRYOUT_ID = process.env.PLAYWRIGHT_CPNS_TRYOUT_ID || '10000000-0000-4000-8000-000000000002';
const CPNS_TOKEN = process.env.PLAYWRIGHT_CPNS_SEED_TOKEN || 'CPNS-SEED-2026';
const EXTERNAL_CPNS_TRYOUT_ID = process.env.PLAYWRIGHT_EXTERNAL_CPNS_TRYOUT_ID || '10000000-0000-4000-8000-000000000005';
const EXTERNAL_CPNS_TOKEN = process.env.PLAYWRIGHT_EXTERNAL_CPNS_SEED_TOKEN || 'CPNS-CCBY-SEED-2026';

test('katalog dan bank soal memfilter jalur/tahun tanpa mencampur paket', async ({ page }) => {
  await login(page);
  await page.goto('/tryout');
  await expect(page.getByRole('heading', { name: 'Katalog Try Out' })).toBeVisible();
  await expect(page.locator('main h2')).toHaveCount(5);
  await page.getByLabel('Filter jalur tryout').selectOption('cpns');
  await expect(page.locator('main h2')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Latihan SKD CPNS 2026 · Paket Singkat' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Latihan SKD CPNS 2026 · Kurasi Eksternal CC BY' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'GodzillaCupu dan kontributor' }).first()).toBeVisible();
  await expect(page.getByText(/CC BY 4\.0/).first()).toBeVisible();
  await page.getByLabel('Filter tahun acuan').selectOption('2026');
  await expect(page.getByText(/110 soal\/100 menit|110 soal \/ 100 menit/).first()).toBeVisible();

  await page.goto('/questions');
  await page.getByLabel('Filter jalur soal').selectOption('kedinasan');
  await expect(page.getByText(/9 soal ditemukan/)).toBeVisible();
  const firstQuestion = page.getByRole('heading', { name: /Upaya menjaga keutuhan/ }).locator('..');
  await expect(firstQuestion.getByText(/Kedinasan · 2026/)).toBeVisible();
  await expect(page.getByText(/Semua anggota klub A/)).toHaveCount(0);
  await page.getByLabel('Filter tryout').selectOption('10000000-0000-4000-8000-000000000003');
  await expect(page.getByText(/9 soal ditemukan/)).toBeVisible();

  await page.getByLabel('Filter jalur soal').selectOption('cpns');
  await expect(page.getByText(/27 soal ditemukan/)).toBeVisible();
  await page.getByLabel('Filter tryout').selectOption(EXTERNAL_CPNS_TRYOUT_ID);
  await expect(page.getByText(/18 soal ditemukan/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'GodzillaCupu dan kontributor' }).first()).toBeVisible();
  await expect(page.getByText(/IdeaLearn memilih 18 soal/).first()).toBeVisible();
  await expect(page.getByText('Kode item sumber: twk-001', { exact: true })).toBeVisible();
});

test('Visi & Misi menampilkan atribusi, batas review, dan acuan resmi per tahun', async ({ page }) => {
  await login(page);
  await page.goto('/tentang');
  await expect(page.getByRole('heading', { name: 'Visi & Misi IdeaLearn', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Atribusi & verifikasi sumber' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'GodzillaCupu dan kontributor' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'CC BY 4.0', exact: true })).toBeVisible();
  await expect(page.getByText(/tiu-001.*tiu-022/)).toBeVisible();
  await expect(page.getByRole('link', { name: /Paparan Informasi SNPMB 2026/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Informasi SNPMB 2027/ })).toBeVisible();
  await expect(page.getByText(/Soal di dalam tryout IdeaLearn adalah soal original/)).toHaveCount(0);
});

test('checklist kurasi tersimpan di server dan dapat dilanjutkan setelah reload', async ({ page, browser }) => {
  await login(page);
  await page.request.put('/api/learning-resources/cpns-kepmen-674-2026/progress', { data: { completed: false } });
  await page.goto('/learn?track=cpns');
  await expect(page.getByRole('heading', { name: 'Belajar Mandiri', level: 1 })).toBeVisible();
  await expect(page.locator('main h3')).toHaveCount(6);
  await expect(page.getByText(/CC BY 4\.0/).first()).toBeVisible();
  await expect(page.getByText(/GodzillaCupu dan kontributor/).first()).toBeVisible();
  const checkbox = page.getByRole('checkbox', { name: 'Tandai selesai: Kepmen PANRB 674/2026' });
  await checkbox.click();
  const completedCheckbox = page.getByRole('checkbox', { name: 'Batalkan selesai: Kepmen PANRB 674/2026' });
  await expect(completedCheckbox).toBeChecked();
  await expect(page.getByText(/1\/6 materi/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Batalkan selesai: Kepmen PANRB 674/2026' })).toBeChecked();

  const secondContext = await browser.newContext();
  const secondPage = await secondContext.newPage();
  await login(secondPage);
  await secondPage.goto('/learn?track=cpns');
  await expect(secondPage.getByRole('checkbox', { name: 'Batalkan selesai: Kepmen PANRB 674/2026' })).toBeChecked();
  await secondContext.close();
  await page.getByRole('checkbox', { name: 'Batalkan selesai: Kepmen PANRB 674/2026' }).click();
  await expect(page.getByRole('checkbox', { name: 'Tandai selesai: Kepmen PANRB 674/2026' })).not.toBeChecked();
  await expect(page.getByText(/0\/6 materi/)).toBeVisible();
});

test('tryout TKP memakai bobot opsi dan menampilkan raw/max score setelah submit', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  await page.goto(`/tryout/${CPNS_TRYOUT_ID}/verify`);
  await page.getByLabel('Token akses').fill(CPNS_TOKEN);
  await page.getByRole('checkbox', { name: /Saya siap memulai/ }).check();
  await page.getByRole('button', { name: 'Lanjut ke Subtes' }).click();
  await expect(page.getByRole('heading', { name: 'Pilihan Subtes' })).toBeVisible();
  await page.getByRole('button', { name: /Mulai Tes/ }).nth(2).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Seorang warga datang');
  await expect(page.getByText(/Bobot jawaban dihitung server/)).toBeVisible();
  await page.getByRole('button', { name: /Menjelaskan kekurangan dan langkah pengurusan/ }).click();
  await page.getByRole('button', { name: /Soal 2,/ }).click();
  await page.getByRole('button', { name: /Memeriksa ulang, memperbaiki, dan melaporkan/ }).click();
  await page.getByRole('button', { name: /Soal 3,/ }).click();
  await page.getByRole('button', { name: /Menjelaskan dengan bahasa sederhana/ }).click();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByRole('heading', { name: 'Skor Latihan: 100%' })).toBeVisible();
  await expect(page.getByText(/15\/15/).first()).toBeVisible();
  await expect(page.getByText('Bobot Tertinggi', { exact: true })).toHaveCount(3);
  await expect(page.getByText(/bukan skor resmi CAT BKN/)).toBeVisible();
});

test('paket eksternal CC BY menampilkan atribusi pada exam dan enam review bernilai maksimum', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  await page.goto(`/tryout/${EXTERNAL_CPNS_TRYOUT_ID}/verify`);
  await page.getByLabel('Token akses').fill(EXTERNAL_CPNS_TOKEN);
  const ready = page.getByRole('checkbox', { name: /Saya siap memulai/ });
  await ready.click();
  await expect(ready).toBeChecked();
  await page.getByRole('button', { name: 'Lanjut ke Subtes' }).click();
  await expect(page.getByRole('heading', { name: 'Pilihan Subtes' })).toBeVisible();
  await page.getByRole('button', { name: /Mulai Tes/ }).nth(2).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Rekan kerja Anda sering bercanda');
  await expect(page.getByRole('link', { name: 'GodzillaCupu dan kontributor' })).toBeVisible();
  await expect(page.getByText(/CC BY 4\.0/).first()).toBeVisible();
  await expect(page.getByText(/sumber tkp-/)).toHaveCount(0);
  await expectNoAxeViolations(page, 'exam paket CC BY');

  const maximumAnswers = [
    'Menegurnya secara baik-baik bahwa candaan itu bisa menyakiti orang lain',
    'Mengecek kebenarannya dari sumber resmi sebelum menanggapi atau menyebarkan',
    'Menolak dan membantunya menghubungi admin untuk membuka akunnya',
    'Tidak mengklik, memverifikasi lewat kanal resmi bank, dan melaporkannya ke tim TI',
    'Mengakui kesalahan, meminta maaf, dan mengusulkan langkah perbaikan',
    'Menolak dan mengingatkannya untuk datang tepat waktu',
  ];
  for (const [index, answer] of maximumAnswers.entries()) {
    if (index > 0) await page.getByRole('button', { name: new RegExp(`Soal ${index + 1},`) }).click();
    const saveResponsePromise = page.waitForResponse((response) => (
      /\/api\/attempts\/[^/]+\/answers\/[^/]+$/.test(new URL(response.url()).pathname)
      && response.request().method() === 'PUT'
    ));
    await page.getByText(answer, { exact: true }).click();
    expect((await saveResponsePromise).status()).toBe(200);
    await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByRole('heading', { name: 'Skor Latihan: 100%' })).toBeVisible();
  await expect(page.getByText(/30\/30/).first()).toBeVisible();
  await expect(page.getByText('Bobot Tertinggi', { exact: true })).toHaveCount(6);
  await expect(page.getByRole('link', { name: 'GodzillaCupu dan kontributor' }).first()).toBeVisible();
  await expect(page.getByText(/sumber tkp-017/)).toBeVisible();
  await expect(page.getByText(/sumber tkp-038/)).toBeVisible();
  await expectNoAxeViolations(page, 'result paket CC BY');
});
