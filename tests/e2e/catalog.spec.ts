import { expect, test } from '@playwright/test';
import { LOGIN, login, SUBTEST_ID } from './helpers';

test('bank soal mendukung pagination, filter subtes/tingkat, pencarian, dan reset', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Bank Soal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bank Soal Latihan' })).toBeVisible();
  await expect(page.getByText(/59 soal ditemukan.*halaman 1 dari 12/)).toBeVisible();
  await expect(page.getByText(/Semua anggota klub A/)).toBeVisible();

  await page.getByRole('button', { name: /Berikutnya/ }).click();
  await expect(page.getByText(/59 soal ditemukan.*halaman 2 dari 12/)).toBeVisible();
  await expect(page.getByText(/Rata-rata empat bilangan/)).toBeVisible();
  await expect(page.getByText(/Kunci Jawaban/)).toHaveCount(0);

  await page.getByLabel('Filter subtes').selectOption(SUBTEST_ID);
  await expect(page.getByText(/3 soal ditemukan.*halaman 1 dari 1/)).toBeVisible();
  await page.getByLabel('Filter tingkat kesulitan').selectOption('Mudah');
  await expect(page.getByText(/2 soal ditemukan/)).toBeVisible();

  await page.getByLabel('Cari soal atau subtes').fill('tabung');
  await page.getByRole('button', { name: 'Cari', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Soal tidak ditemukan' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset Filter' }).click();
  await expect(page.getByText(/59 soal ditemukan/)).toBeVisible();

  await page.getByLabel('Cari soal atau subtes').fill('tabung');
  await page.getByRole('button', { name: 'Cari', exact: true }).click();
  await expect(page.getByText(/1 soal ditemukan/)).toBeVisible();
  await expect(page.getByText(/Sebuah tabung memiliki jari-jari/)).toBeVisible();
});

test('Navigasi Jurusan menampilkan 20 data resmi, metadata, filter, dan pilihan', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Navigasi Jurusan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Navigasi Jurusan', level: 1 })).toBeVisible();
  await expect(page.locator('main h2')).toHaveCount(20);
  await expect(page.getByText(/bukan seluruh prodi Indonesia/)).toBeVisible();

  await page.getByLabel('Filter jenjang').selectOption('D4');
  await page.getByLabel('Cari universitas atau program').fill('Teknik Informatika');
  await expect(page.locator('main h2')).toHaveCount(2);
  await page.getByLabel('Filter universitas').selectOption({ label: 'Politeknik Negeri Bandung' });
  await expect(page.locator('main h2')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Teknik Informatika', level: 2 })).toBeVisible();
  await expect(page.getByText(/diperbarui 25 Mei 2026/)).toBeVisible();
  const source = page.getByRole('link', { name: /Sumber resmi SNPMB 2026/ });
  await expect(source).toHaveAttribute('href', /files\.snpmb\.id\/web2026/);

  await page.getByRole('button', { name: 'Pilih untuk Pilihan 1' }).click();
  await expect(page.getByRole('button', { name: 'Batalkan Pilihan' })).toBeVisible();
  await expect(page.locator('span').filter({ hasText: /^Pilihan 1$/ })).toBeVisible();
});

test('route protected kembali ke tujuan setelah login', async ({ page }) => {
  await page.goto('/history');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email', { exact: true }).fill(LOGIN.email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(LOGIN.password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole('heading', { name: 'Riwayat Try Out', level: 1 })).toBeVisible();
});

test('session browser pulih dengan refresh cookie setelah access cookie hilang', async ({ page, context }) => {
  await login(page);
  const cookies = await context.cookies();
  const refresh = cookies.find((cookie) => cookie.name === 'snbt_refresh');
  expect(refresh).toBeTruthy();
  await context.clearCookies();
  await context.addCookies([{
    name: 'snbt_refresh',
    value: refresh!.value,
    url: new URL(page.url()).origin,
    httpOnly: true,
    sameSite: 'Lax',
  }]);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /^Halo,/ })).toBeVisible();
  const rotated = (await context.cookies()).find((cookie) => cookie.name === 'snbt_refresh');
  expect(rotated?.value).not.toBe(refresh!.value);
});

test('drawer mobile dapat ditutup dengan Escape, focus trap, dan navigasi keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  const menuButton = page.getByRole('button', { name: 'Buka menu navigasi' });
  await menuButton.click();
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: 'Tutup menu', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Tutup menu', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  await expect(menuButton).toBeFocused();

  await menuButton.click();
  await page.getByRole('link', { name: 'Bank Soal', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/questions$/);
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { name: 'Bank Soal Latihan' })).toBeVisible();
});
