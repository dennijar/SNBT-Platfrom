import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { AttemptQuestions, StartAttemptResponse } from '../../shared/types';

export const TRYOUT_ID = process.env.PLAYWRIGHT_TRYOUT_ID || '10000000-0000-4000-8000-000000000001';
export const SUBTEST_ID = process.env.PLAYWRIGHT_SUBTEST_ID || '20000000-0000-4000-8000-000000000001';
export const TOKEN = process.env.PLAYWRIGHT_SEED_TOKEN || 'SNBT-SEED-2026';
export const LOGIN = {
  email: process.env.PLAYWRIGHT_USER_EMAIL || 'siswa@example.test',
  password: process.env.PLAYWRIGHT_USER_PASSWORD || 'Belajar123!',
};

export function acceptDialogs(page: Page) {
  page.on('dialog', (dialog) => { void dialog.accept(); });
}

export async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(LOGIN.email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(LOGIN.password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /^Halo,/ })).toBeVisible();
}

export async function enterFirstAttempt(page: Page) {
  await page.getByRole('link', { name: 'Try Out', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Katalog Try Out' })).toBeVisible();
  await page.getByRole('link', { name: /Verifikasi & Kerjakan/ }).first().click();
  await page.getByLabel('Token akses').fill(TOKEN);
  await page.getByRole('checkbox', { name: /Saya siap memulai/ }).check();
  await page.getByRole('button', { name: 'Lanjut ke Subtes' }).click();
  await expect(page.getByRole('heading', { name: 'Pilihan Subtes' })).toBeVisible();

  const startResponsePromise = page.waitForResponse((response) => (
    response.url().endsWith('/api/attempts') && response.request().method() === 'POST'
  ));
  const questionsResponsePromise = page.waitForResponse((response) => (
    /\/api\/attempts\/[^/]+\/questions$/.test(new URL(response.url()).pathname)
    && response.request().method() === 'GET'
  ));
  await page.getByRole('button', { name: /Mulai Tes/ }).first().click();
  const startResponse = await startResponsePromise;
  const questionsResponse = await questionsResponsePromise;
  expect(startResponse.status()).toBe(201);
  expect(questionsResponse.status()).toBe(200);
  const started = await startResponse.json() as StartAttemptResponse;
  const questions = await questionsResponse.json() as AttemptQuestions;
  await expect(page).toHaveURL(new RegExp(`/exam/${started.attemptId}$`));
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Semua anggota klub A');
  return { attemptId: started.attemptId, questions };
}

export async function expectNoAxeViolations(page: Page, label: string) {
  // Jangan mengukur kontras ketika animasi fade masih membuat elemen transparan.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const details = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    description: violation.description,
    nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
  }));
  expect(details, `${label}: ${JSON.stringify(details, null, 2)}`).toEqual([]);
}
