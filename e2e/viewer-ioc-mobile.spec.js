import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('mobile IOC sheet loads a list and marks cards', async ({ page }) => {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);

  await page.getByRole('button', { name: 'More actions' }).tap();
  await page.getByRole('button', { name: /Match IOCs/ }).tap();
  await page.getByRole('textbox', { name: 'Paste your list' }).fill('github.com');
  await page.getByRole('button', { name: 'Match this history' }).tap();
  await page.getByRole('switch', { name: 'Show matching rows only' }).tap();
  await page.getByRole('button', { name: 'Close IOC matching' }).tap();

  const cards = page.locator('article');
  await expect(cards.first()).toContainText('IOC');
  for (const card of await cards.all()) await expect(card).toContainText('github.com');
  await expect(page.getByRole('button', { name: 'Remove IOC matches only' })).toBeVisible();
});
