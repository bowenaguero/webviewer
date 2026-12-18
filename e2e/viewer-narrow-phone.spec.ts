import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

test.describe('Narrow phone', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('toolbar actions stay inside the screen', async ({ page }) => {
    const more = page.getByRole('button', { name: 'More actions' });
    await expect(more).toBeVisible();
    const box = await more.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('a link with a reversed or invalid date range still opens a sensible view', async ({ page }) => {
    await page.goto('/viewer?from=2026-01-15&to=2026-01-10');
    await expect(page.getByRole('status').first()).toContainText('10 results');
    await page.goto('/viewer?from=garbage');
    await expect(page.getByRole('status').first()).toContainText('26 results');
  });
});
