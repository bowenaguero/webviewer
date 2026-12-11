import { createHash } from 'crypto';
import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

const invoiceHash = createHash('sha256').update('invoice-attachment.zip').digest('hex');

async function loadList(page, text) {
  await page.getByRole('button', { name: 'IOCs' }).click();
  await page.getByRole('textbox', { name: /Paste indicators|Replace the list/ }).fill(text);
  await page.getByRole('button', { name: /Load list|Replace list/ }).click();
}

test.describe('IOC matching', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('marks matching rows and narrows to them from the chip', async ({ page }) => {
    await loadList(page, 'hxxps://github[.]com\n198.51.100.7');
    await expect(page.getByText('2 indicators loaded')).toBeVisible();
    await page.getByRole('switch', { name: 'Show matching rows only' }).click();
    await page.getByRole('button', { name: /^Show \d+ results?$/ }).click();

    await expect(page).toHaveURL(/ioc=1/);
    const rows = page.locator('table tbody tr[data-history-row]');
    await expect(rows.first()).toContainText('github.com');
    for (const row of await rows.all()) {
      await expect(row).toContainText('IOC');
      await expect(row).toContainText('github.com');
    }

    await page.getByRole('button', { name: 'Remove IOC matches only' }).click();
    await expect(page).not.toHaveURL(/ioc=1/);
    await expect(rows.filter({ hasNotText: 'github.com' }).first()).toBeVisible();
  });

  test('matches a download by its file hash and keeps the list after a reload', async ({ page }) => {
    await loadList(page, `# feed\n${invoiceHash.toUpperCase()}`);
    await page.getByRole('switch', { name: 'Show matching rows only' }).click();
    await page.getByRole('button', { name: 'Close IOC list' }).click();

    const rows = page.locator('table tbody tr[data-history-row]');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('invoice-attachment.zip');

    await page.reload();
    await expect(page.locator('table tbody tr[data-history-row]')).toHaveCount(1);
    await page.getByRole('button', { name: /IOCs/ }).click();
    await expect(page.getByText('1 indicator loaded')).toBeVisible();
  });

  test('loads a CSV file, reports skipped lines, and clears the list', async ({ page }) => {
    await page.getByRole('button', { name: 'IOCs' }).click();
    await page.getByLabel('IOC file').setInputFiles({
      name: 'feed.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('indicator,note\ngithub.com,c2\nnot an indicator,x\n'),
    });
    await expect(page.getByRole('status').filter({ hasText: 'feed.csv' })).toContainText('1 domain');
    await page.getByRole('button', { name: 'Load list' }).click();
    await expect(page.getByText('1 indicator loaded')).toBeVisible();

    await page.getByRole('button', { name: 'Clear list' }).click();
    await expect(page.getByText('indicator loaded')).toHaveCount(0);
  });

  test('never sends the list over the network', async ({ page }) => {
    const external = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (!['localhost', '127.0.0.1'].includes(url.hostname) && !url.protocol.startsWith('data')) external.push(request.url());
    });
    await loadList(page, 'github.com');
    await page.getByRole('switch', { name: 'Show matching rows only' }).click();
    await expect(page.getByText('1 indicator loaded')).toBeVisible();
    expect(external.filter((url) => url.includes('github.com'))).toEqual([]);
  });
});
