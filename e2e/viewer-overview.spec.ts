import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForTableLoad } from './helpers/fixtures';

// These specs want the overview's first-open behavior, so they start with no saved choice.
test.use({ storageState: { cookies: [], origins: [] } });

async function loadHistory(page: import('@playwright/test').Page) {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.evaluate(() => window.localStorage.clear());
  await page.locator('input[type="file"]').first().setInputFiles(fixtures.chromeHistory);
  const view = page.getByRole('link', { name: 'View history', exact: true });
  await view.waitFor({ timeout: 60000 });
  await view.click();
  await page.waitForURL(/\/viewer/);
}

test.describe('overview', () => {
  test('opens on a new file and summarizes it', async ({ page }) => {
    await loadHistory(page);
    const sheet = page.getByRole('dialog', { name: 'Overview' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('region', { name: 'Top sites' })).toContainText('example.com');
    await expect(sheet.getByRole('region', { name: 'Downloads' })).toContainText('invoice-attachment.zip');
    await expect(sheet.getByRole('region', { name: 'Recent searches' })).toContainText('invoice payment portal');
    await expect(sheet.getByRole('img', { name: /Activity by hour/ })).toBeVisible();

    await page.getByRole('button', { name: 'Close overview' }).click();
    await expect(sheet).toBeHidden();
    // The same file does not open it again.
    await page.reload();
    await waitForTableLoad(page);
    await expect(sheet).toBeHidden();
  });

  test('a row in the overview filters the table to it', async ({ page }) => {
    await loadHistory(page);
    const sheet = page.getByRole('dialog', { name: 'Overview' });
    await sheet.getByRole('region', { name: 'Top sites' }).getByRole('button', { name: /example\.com/ }).click();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/q=apex%3Aexample\.com|q=apex:example\.com/);
    await waitForTableLoad(page);
    await expect(page.locator('table tbody tr[data-history-row]').first()).toContainText('example.com');
  });

  test('opens from the toolbar and the o key, and can be turned off', async ({ page }) => {
    await loadHistory(page);
    const sheet = page.getByRole('dialog', { name: 'Overview' });
    await sheet.getByRole('switch', { name: 'Open when a new file loads' }).click();
    await page.getByRole('button', { name: 'Close overview' }).click();
    await expect(sheet).toBeHidden();

    await page.keyboard.press('o');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await page.getByRole('button', { name: 'Overview' }).first().click();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('switch', { name: 'Open when a new file loads' })).toHaveAttribute('aria-checked', 'false');
  });
});
