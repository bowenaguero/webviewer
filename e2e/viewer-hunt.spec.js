import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

test.describe('Viewer hunt and pivot', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('shows how many rows share a host and still accepts host:', async ({ page }) => {
    await page.locator('table tbody tr[data-history-row]').filter({ hasText: 'github.com' }).first().click();
    await expect(page.getByRole('button', { name: 'Filter to host github.com' })).toHaveCount(0);
    await expect(page.getByText(/\d+ in this file/).first()).toBeVisible();
    await page.getByRole('textbox', { name: 'Search history' }).fill('host:github.com');
    await expect(page).toHaveURL(/host(?:%3A|:)github\.com/);
    await expect(page.getByRole('button', { name: 'Remove Host: github.com' })).toBeVisible();
  });

  test('filters downloads by extension from the search box', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Search history' }).fill('ext:zip');
    await expect(page.getByText('invoice-attachment.zip').first()).toBeVisible();
    await expect(page.locator('table tbody tr')).toHaveCount(1);
  });

  test('focuses search with slash and exports the current rows', async ({ page }) => {
    await page.locator('body').click();
    await page.keyboard.press('/');
    await expect(page.getByRole('textbox', { name: 'Search history' })).toBeFocused();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('button', { name: /^Export \d+ results?$/ }).click();
    await page.getByRole('button', { name: 'JSON' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });

  test('documents field search in Help', async ({ page }) => {
    await page.getByRole('banner').getByRole('button', { name: 'Getting started' }).click();
    await expect(page.getByText('host:example.com ext:zip')).toBeVisible();
  });
});
