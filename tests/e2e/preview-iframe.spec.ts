import { expect, test } from '@playwright/test';
import { LOGIN } from './helpers';

test('sesi dan halaman protected tetap bekerja dalam preview iframe lintas-situs', async ({ page, context, baseURL }) => {
  const appURL = new URL(baseURL || 'http://127.0.0.1:3000');
  if (appURL.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(appURL.hostname)) {
    test.skip(true, 'Simulasi iframe lokal hanya memakai HTTP localhost/127.0.0.1.');
    return;
  }

  const appOrigin = appURL.origin;
  const parentHost = appURL.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
  const parentOrigin = `http://${parentHost}:4000`;
  const failedResponses: string[] = [];
  page.on('response', (response) => {
    if (response.url().startsWith(`${appOrigin}/api/`) && response.status() >= 400) {
      failedResponses.push(`${response.status()} ${new URL(response.url()).pathname}`);
    }
  });

  await page.route(`${parentOrigin}/`, (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html><body><iframe title="Preview SNBT" src="${appOrigin}/login" style="width:1200px;height:800px"></iframe></body></html>`,
  }));
  await page.goto(`${parentOrigin}/`);
  const child = page.frames().find((frame) => frame.parentFrame() === page.mainFrame());
  if (!child) throw new Error('Frame preview tidak ditemukan.');

  await child.waitForURL(`${appOrigin}/login`);
  await child.getByLabel('Email', { exact: true }).fill(LOGIN.email);
  await child.getByLabel('Kata sandi', { exact: true }).fill(LOGIN.password);
  await child.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(child.getByRole('heading', { name: /^Halo,/ })).toBeVisible();
  await expect(child.getByText('Total Attempt', { exact: true })).toBeVisible();

  for (const [path, heading] of [
    ['/tryout', 'Katalog Try Out'],
    ['/questions', 'Bank Soal Latihan'],
    ['/history', 'Riwayat Try Out'],
    ['/majors', 'Navigasi Jurusan'],
  ] as const) {
    await child.goto(`${appOrigin}${path}`);
    await expect(child.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  }

  const cookies = await context.cookies(appOrigin);
  for (const name of ['snbt_access', 'snbt_refresh']) {
    const cookie = cookies.find((item) => item.name === name);
    expect(cookie, `${name} harus tersimpan`).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.secure).toBe(true);
    expect(cookie?.sameSite).toBe('None');
  }
  expect(failedResponses).toEqual([]);
});
