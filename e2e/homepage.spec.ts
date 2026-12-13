import { test, expect } from '@playwright/test';
import { clearIndexedDB } from './helpers/fixtures';

const WINDOWS_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const MAC_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

test.describe('Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.reload();
  });

  test('shows a readable not-found page that links home', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response!.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL('/');
  });

  test('has no logo on the start page and keeps the footer links at touch size', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Home' })).toHaveCount(0);
    for (const locator of [
      page.getByRole('link', { name: 'GitHub' }),
      page.getByRole('link', { name: 'Coffee' }),
    ]) {
      const box = await locator.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('shows the invalid-file state inside the drop target', async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a database'),
    });
    const zone = page.getByLabel('Upload browser history file').first();
    await expect(zone.getByText('Drop another file to try again')).toBeVisible();
    await expect(page.getByText('This file is not a SQLite database')).toBeVisible();
  });

  test.describe('help pane', () => {
    test('closes when the backdrop is clicked', async ({ page }) => {
      await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
      const help = page.getByRole('dialog', { name: 'Getting started' });
      await expect(help).toBeVisible();
      await page.mouse.click(80, 300);
      await expect(help).toBeHidden();
    });

    test('lists only the paths for the chosen system', async ({ page }) => {
      await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
      const help = page.getByRole('dialog', { name: 'Getting started' });

      await help.getByRole('button', { name: 'Linux', exact: true }).click();
      await expect(help.getByText('~/.config/google-chrome/Default/History')).toBeVisible();
      await expect(help.getByText('~/Library/Safari/History.db')).toHaveCount(0);
      await expect(help.getByText('Safari keeps its history on macOS only.')).toBeVisible();

      await help.getByRole('button', { name: 'macOS', exact: true }).click();
      await expect(help.getByText('~/Library/Safari/History.db')).toBeVisible();
      await expect(help.getByText('~/.config/google-chrome/Default/History')).toHaveCount(0);
      await expect(help.getByText('Safari keeps its history on macOS only.')).toHaveCount(0);
    });

    test('starts on the visitor system', async ({ browser }) => {
      for (const [userAgent, button] of [
        [WINDOWS_UA, 'Windows'],
        [MAC_UA, 'macOS'],
      ]) {
        const context = await browser.newContext({ userAgent });
        const page = await context.newPage();
        await page.goto('/');
        await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
        const help = page.getByRole('dialog', { name: 'Getting started' });
        await expect(help.getByRole('button', { name: button, exact: true })).toHaveAttribute('aria-pressed', 'true');
        await context.close();
      }
    });

    test('fills the width of a phone screen', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
      const help = page.getByRole('dialog', { name: 'Getting started' });
      await expect(help).toBeVisible();
      await expect.poll(async () => Math.round((await help.boundingBox())!.width)).toBe(390);
    });
  });
});
