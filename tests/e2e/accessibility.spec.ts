import { expect, test } from '@playwright/test';
import { acceptDialogs, enterFirstAttempt, expectNoAxeViolations, login } from './helpers';

test('audit axe pada login, dashboard, katalog belajar, Visi & Misi, bank soal, dan jurusan', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Selamat datang kembali' })).toBeVisible();
  await expectNoAxeViolations(page, 'login');

  await login(page);
  await expectNoAxeViolations(page, 'dashboard');
  await page.goto('/learn?track=cpns');
  await expect(page.getByRole('heading', { name: 'Belajar Mandiri', level: 1 })).toBeVisible();
  await expectNoAxeViolations(page, 'belajar mandiri');
  await page.goto('/tentang');
  await expect(page.getByRole('heading', { name: 'Visi & Misi IdeaLearn', level: 1 })).toBeVisible();
  await expectNoAxeViolations(page, 'Visi & Misi');
  await page.goto('/questions');
  await expect(page.getByRole('heading', { name: 'Bank Soal Latihan' })).toBeVisible();
  await expectNoAxeViolations(page, 'bank soal');
  await page.goto('/majors');
  await expect(page.getByRole('heading', { name: 'Navigasi Jurusan', level: 1 })).toBeVisible();
  await expectNoAxeViolations(page, 'jurusan');
});

test('audit axe pada exam, result, dan drawer mobile', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  await enterFirstAttempt(page);
  await expectNoAxeViolations(page, 'exam');
  await page.getByRole('button', { name: /Soal 3,/ }).click();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page).toHaveURL(/\/result\//);
  await expectNoAxeViolations(page, 'result');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Buka menu navigasi' }).click();
  await expect(page.getByRole('dialog', { name: 'Navigasi utama' })).toBeVisible();
  await expectNoAxeViolations(page, 'drawer mobile');
});

test('audit axe pada dashboard, exam, dan result dalam mode gelap', async ({ page }) => {
  test.setTimeout(90_000);
  acceptDialogs(page);
  await login(page);
  await page.getByRole('button', { name: 'Aktifkan mode gelap' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expectNoAxeViolations(page, 'dashboard mode gelap');
  await enterFirstAttempt(page);
  await expectNoAxeViolations(page, 'exam mode gelap');
  await page.getByRole('button', { name: /Soal 3,/ }).click();
  await page.getByRole('button', { name: /Selesai & Kumpulkan/ }).click();
  await expect(page).toHaveURL(/\/result\//);
  await expectNoAxeViolations(page, 'result mode gelap');
});
