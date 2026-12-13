import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('mobile timeline fits the screen and shows everything around a card', async ({ page }) => {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);

  const chart = page.locator('[data-timeline-chart]');
  await expect(chart).toBeVisible();
  const box = await chart.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.locator('article').first().tap();
  await page.getByRole('button', { name: /^Actions/ }).tap();
  await page.getByRole('menuitem', { name: /Events around this time/ }).click();
  await page.getByRole('menuitem', { name: '±5 min' }).tap();
  await expect(page).toHaveURL(/win=\d+-\d+/);
  await expect(page.getByRole('button', { name: /^Remove Time / })).toBeVisible();
});
