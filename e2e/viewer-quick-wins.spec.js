import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

test.describe('Viewer quick wins', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.evaluate(() => localStorage.removeItem('webviewer.timeZone'));
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('shows UTC timestamps and keeps a local-time choice', async ({ page }) => {
    await page.getByRole('button', { name: 'View settings' }).click();
    await expect(page.getByRole('button', { name: 'UTC', pressed: true })).toBeVisible();
    await expect(page.locator('table tbody').getByText(/\d{2}:\d{2}:\d{2} UTC/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Local', pressed: false }).click();
    await expect(page.getByRole('button', { name: 'Local', pressed: true })).toBeVisible();

    await page.reload();
    await waitForTableLoad(page);
    await page.getByRole('button', { name: 'View settings' }).click();
    await expect(page.getByRole('button', { name: 'Local', pressed: true })).toBeVisible();
  });

  test('sorts newest or oldest from the time column', async ({ page }) => {
    const header = page.getByRole('columnheader', { name: /Time/ });
    await expect(header).toHaveAttribute('aria-sort', 'descending');
    const first = await page.locator('table tbody tr[data-history-row]').first().innerText();
    await header.getByRole('button', { name: /Time/ }).click();
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    await expect(page).toHaveURL(/sort=asc/);
    await expect(page.locator('table tbody tr[data-history-row]').first()).not.toHaveText(first);
  });

  test('highlights a literal match and restores it from the URL', async ({ page }) => {
    const search = page.getByRole('textbox', { name: 'Search history' });
    await search.fill('github');
    await expect(page).toHaveURL(/q=github/, { timeout: 5000 });
    await expect(page.locator('mark').first()).toBeVisible();

    await page.reload();
    await waitForTableLoad(page);
    await expect(page.getByRole('textbox', { name: 'Search history' })).toHaveValue('github');
    await expect(page.locator('mark').first()).toBeVisible();
  });

  test('shows the download file name and the chain URL', async ({ page }) => {
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.locator('#history-filters').getByText('Download', { exact: true }).click();
    await page.keyboard.press('Escape');

    await expect(page.getByText('invoice-attachment.zip').first()).toBeVisible();
    await expect(page.getByText('https://example.com/files/invoice-attachment.zip').first()).toBeVisible();
    await page.locator('table tbody tr[data-history-row]').filter({ hasText: 'invoice-attachment.zip' }).click();
    await expect(page.getByText('https://example.com/invoice-portal').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy referrer/ })).toBeVisible();
  });
});
