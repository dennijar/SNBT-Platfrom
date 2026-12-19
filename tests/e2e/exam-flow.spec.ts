import { expect, test } from '@playwright/test';
import { acceptDialogs, enterFirstAttempt, login, SUBTEST_ID, TOKEN, TRYOUT_ID } from './helpers';

test('login–token–attempt–save–reload–submit–result–riwayat dan sinkronisasi lintas sesi', async ({ page, browser }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  const { attemptId, questions } = await enterFirstAttempt(page);
  expect(JSON.stringify(questions)).not.toContain('correctOption');
  expect(JSON.stringify(questions)).not.toContain('solutionSteps');

  const firstAnswer = page.getByRole('button', { name: /Rina suka membaca/ });
  await firstAnswer.click();
  await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  await page.reload();
  await expect(firstAnswer).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: /Soal 2,/ }).click();
  await page.getByRole('button', { name: /Jadi, pasti hujan\.$/ }).click();
  await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Soal 3,/ }).click();
  await page.getByRole('button', { name: /12 habis dibagi 3$/ }).click();
  await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();

  await expect(page).toHaveURL(new RegExp(`/result/${attemptId}$`));
  await expect(page.getByRole('heading', { name: 'Ujian Selesai!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Skor Latihan: 100%' })).toBeVisible();
  await expect(page.getByText('Kunci Jawaban', { exact: true })).toHaveCount(3);
  await expect(page.getByText(/bukan skor resmi SNBT\/IRT/)).toBeVisible();

  await page.getByRole('link', { name: 'Lihat Riwayat', exact: true }).click();
  await expect(page).toHaveURL(/\/history$/);
  const historyRow = page.getByRole('row').filter({ has: page.locator(`a[href="/result/${attemptId}"]`) });
  await expect(historyRow).toHaveCount(1);
  await expect(historyRow).toContainText('Penalaran Umum');
  await expect(historyRow).toContainText('100%');

  const secondContext = await browser.newContext();
  const secondPage = await secondContext.newPage();
  await login(secondPage);
  await secondPage.goto(`/result/${attemptId}`);
  await expect(secondPage.getByRole('heading', { name: 'Skor Latihan: 100%' })).toBeVisible();
  await secondPage.goto('/history');
  const secondSessionRow = secondPage.getByRole('row').filter({ has: secondPage.locator(`a[href="/result/${attemptId}"]`) });
  await expect(secondSessionRow).toHaveCount(1);
  await expect(secondSessionRow).toContainText('100%');
  await secondContext.close();
});

test('token salah tetap ditolak dan diverifikasi ulang oleh API saat attempt', async ({ page }) => {
  await login(page);
  await page.goto(`/tryout/${TRYOUT_ID}/verify`);
  await page.getByLabel('Token akses').fill('SALAH-12345');
  await page.getByRole('checkbox', { name: /Saya siap memulai/ }).check();
  await page.getByRole('button', { name: 'Lanjut ke Subtes' }).click();
  await expect(page.getByText(/Token tidak valid, kedaluwarsa, atau kuotanya habis/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/tryout/${TRYOUT_ID}/verify$`));

  const directStart = await page.request.post('/api/attempts', {
    data: { tryoutId: TRYOUT_ID, subtestId: SUBTEST_ID, token: 'SALAH-12345' },
  });
  expect(directStart.status()).toBe(403);
  const validToken = await page.request.post('/api/tokens/verify', {
    data: { tryoutId: TRYOUT_ID, token: TOKEN },
  });
  expect(validToken.status()).toBe(200);
});

test('kegagalan jaringan memblokir submit dan jawaban dapat dikirim ulang', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  await enterFirstAttempt(page);

  await page.route('**/api/attempts/*/answers/*', (route) => route.abort('failed'));
  await page.getByRole('button', { name: /Rina suka membaca/ }).click();
  await expect(page.getByText(/Status simpan:/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Soal 1, gagal disimpan/ })).toBeVisible();

  await page.getByRole('button', { name: /Soal 3, belum dijawab/ }).click();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page.getByText(/Simpan ulang jawaban yang ditandai/)).toBeVisible();
  await expect(page).toHaveURL(/\/exam\//);

  await page.unroute('**/api/attempts/*/answers/*');
  const warning = page.locator('div[role="status"]').filter({ hasText: 'Status simpan:' });
  await warning.getByRole('button', { name: 'Soal 1', exact: true }).click();
  await page.getByRole('button', { name: /Rina suka membaca/ }).click();
  await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Soal 3,/ }).click();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByRole('heading', { name: 'Skor Latihan: 33%' })).toBeVisible();
});

test('jawaban cepat pada soal yang sama dikirim berurutan dan pilihan terakhir menang', async ({ page }) => {
  acceptDialogs(page);
  await login(page);
  const { attemptId, questions } = await enterFirstAttempt(page);
  const selectedOptions: number[] = [];
  await page.route('**/api/attempts/*/answers/*', async (route) => {
    const body = route.request().postDataJSON() as { selectedOption: number };
    selectedOptions.push(body.selectedOption);
    if (selectedOptions.length === 1) await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });

  await page.getByRole('button', { name: /Rina suka membaca/ }).click();
  await page.getByRole('button', { name: /Rina pasti anggota klub lain/ }).click();
  await expect(page.getByText('Tersimpan di server', { exact: true })).toBeVisible();
  expect(selectedOptions).toEqual([0, 1]);

  const restoredResponse = await page.request.get(`/api/attempts/${attemptId}/questions`);
  const restored = await restoredResponse.json() as typeof questions;
  expect(restored.answers[questions.questions[0].id]).toBe(1);
});

test('timer tampilan melakukan auto-submit; kedaluwarsa server diuji terpisah di unit/SQL', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await page.clock.install({ time: new Date('2026-06-01T08:00:00.000Z') });
  await login(page);
  await enterFirstAttempt(page);
  await page.clock.fastForward(600_000);
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByRole('heading', { name: 'Skor Latihan: 0%' })).toBeVisible();
});
