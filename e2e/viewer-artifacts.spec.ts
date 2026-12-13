import { test, expect, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

const rows = (page: Page) => page.locator('table tbody tr[data-history-row]');

async function addFile(page: Page, file: string, expectedFiles: number) {
  await page.locator('input[aria-label="Add another browser file"]').setInputFiles(file);
  await expect(page.getByRole('list', { name: 'Files' }).getByRole('listitem')).toHaveCount(expectedFiles, {
    timeout: 30000,
  });
}

test.describe('browser artifacts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').first().setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });
  });

  test('adds logins, cookies, form history, and extensions to the loaded history', async ({ page }) => {
    const summary = page.locator('main');
    await addFile(page, fixtures.chromeLogins, 2);
    const files = summary.getByRole('list', { name: 'Files' });
    await expect(files.getByRole('listitem')).toHaveCount(2);
    await expect(files).toContainText('chrome-login-data');
    await expect(files).toContainText('Saved logins');
    await addFile(page, fixtures.chromeCookies, 3);
    await addFile(page, fixtures.chromeFormHistory, 4);
    await addFile(page, fixtures.chromeExtensions, 5);
    await expect(summary).toContainText('3 extensions');
    await expect(summary).toContainText('4 form entries');

    await page.getByRole('link', { name: 'View history', exact: true }).click();
    await page.waitForURL(/\/viewer/);
    await waitForTableLoad(page);

    await page.getByRole('searchbox').or(page.getByRole('textbox', { name: /search/i })).first().fill('type:Login');
    await expect(rows(page)).toHaveCount(4);
    await expect(rows(page).filter({ hasText: 'ap-clerk' })).toHaveCount(1);

    await rows(page).filter({ hasText: 'ap-clerk' }).click();
    const detail = page.locator('table tbody tr[aria-level="2"]');
    await detail.getByRole('button', { name: /^Actions/ }).click();
    await page.getByRole('menuitem', { name: /^Look up / }).click();
    await expect(page.getByRole('menuitem', { name: /urlquery/ })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /AbuseIPDB/ })).toHaveCount(0);
  });

  test('keeps the saved history when an added file has nothing to read', async ({ page }) => {
    await page.locator('input[aria-label="Add another browser file"]').setInputFiles({
      name: 'notes.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":"world"}'),
    });
    await expect(page.getByText(/no history, login, cookie, form, or extension rows/)).toBeVisible({ timeout: 30000 });
    await expect(page.locator('main')).toContainText('chrome-history.db');
    await page.getByRole('link', { name: 'View saved history' }).or(page.getByRole('link', { name: 'View history' })).first().click();
    await page.waitForURL(/\/viewer/);
    await waitForTableLoad(page);
    expect(await rows(page).count()).toBeGreaterThan(5);
  });

  test('opens Firefox extensions as the first file', async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.reload();
    await page.locator('input[type="file"]').first().setInputFiles(fixtures.firefoxExtensions);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).first()).toContainText('Extension');
  });
});
