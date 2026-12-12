import { test, expect, type Locator, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'America/New_York',
});

test.describe('Mobile filters sheet', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('every control changes the results, and reset restores them', async ({ page }) => {
    const newestDay = (await page.locator('article').first().innerText()).match(/\d{4}-\d{2}-\d{2}/)![0];

    await page.getByRole('button', { name: 'View settings' }).tap();
    await page.getByRole('button', { name: 'Local' }).tap();
    await expect(page.locator('article').first()).toContainText('EST');
    await expect(page.locator('article').first()).not.toContainText('UTC');

    await page.getByRole('button', { name: 'UTC' }).tap();
    const beforeSort = await page.locator('article').first().innerText();
    await page.getByRole('button', { name: 'Oldest' }).tap();
    await expect(page.locator('article').first()).not.toHaveText(beforeSort);
    await page.getByRole('button', { name: 'View settings' }).tap();

    await page.getByRole('button', { name: '15 per page' }).tap();
    await page.getByRole('menuitem', { name: '50' }).tap();
    await expect(page.locator('article')).toHaveCount(26);

    await page.getByRole('button', { name: 'Date range, All' }).tap();
    await page.getByRole('button', { name: '7d' }).tap();
    await expect.poll(() => listedCount(page)).toBeLessThan(26);
    const weekCount = await listedCount(page);
    expect(weekCount).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Date range, 7d' }).tap();
    await page.getByRole('button', { name: 'Custom' }).tap();
    await page.getByRole('textbox', { name: 'From', exact: true }).fill(newestDay);
    await page.getByRole('textbox', { name: 'To', exact: true }).fill(newestDay);
    await expect.poll(() => listedCount(page)).toBeLessThan(weekCount);
    expect(await listedCount(page)).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'All' }).tap();
    await expect.poll(() => listedCount(page)).toBe(26);

    const sheet = await openFilters(page);
    await sheet.getByRole('button', { name: 'Download', exact: true }).tap();
    await expect(sheet.getByRole('button', { name: 'Show 2 results' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Show 2 results' }).tap();
    await expect(page.locator('article').filter({ hasText: 'invoice-attachment.zip' }).first()).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'Technology - BBC News' })).toHaveCount(0);

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Download', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Visit', exact: true }).tap();
    await expect(showButton(sheet)).not.toHaveText('Show 26 results');
    await showButton(sheet).tap();
    await expect(page.locator('article').filter({ hasText: 'Technology - BBC News' }).first()).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'invoice-attachment.zip' })).toHaveCount(0);

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Visit', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Keyword', exact: true }).tap();
    await expect(showButton(sheet)).not.toHaveText('Show 26 results');
    const keywordCount = await resultCount(sheet);
    expect(keywordCount).toBeGreaterThan(0);
    await sheet.getByRole('button', { name: 'Keyword', exact: true }).tap();
    await expect(sheet.getByRole('button', { name: 'Show 26 results' })).toBeVisible();
    await showButton(sheet).tap();

    await openFilters(page);
    await sheet.getByRole('switch', { name: 'Rare hosts only' }).tap();
    await expect(sheet.getByRole('spinbutton', { name: 'Times or fewer' })).toHaveValue('1');
    await expect.poll(() => resultCount(sheet)).toBeLessThan(26);
    await sheet.getByRole('spinbutton', { name: 'Times or fewer' }).fill('50');
    await expect.poll(() => resultCount(sheet)).toBe(26);
    await showButton(sheet).tap();
    await expect(page.getByRole('button', { name: /Filters/ }).first()).toContainText('1');

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Reset filters' }).tap();
    await expect(sheet.getByRole('button', { name: 'Show 26 results' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Show 26 results' }).tap();
    await expect(sheet).toBeHidden();
    await expect(page.locator('article')).toHaveCount(15);
    await expect(page.locator('article').first()).toContainText('UTC');
    await expect(page.getByRole('button', { name: 'Date range, All' })).toBeVisible();
    await expect(page.getByRole('button', { name: '15 per page' })).toBeVisible();
  });

  test('the filters sheet does not stretch the results row', async ({ page }) => {
    const row = page.locator('[data-results-row]');
    const before = await row.boundingBox();
    await page.getByRole('button', { name: 'Filters' }).tap();
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    const after = await row.boundingBox();
    expect(Math.abs(after!.height - before!.height)).toBeLessThan(2);
    expect(Math.abs(after!.width - before!.width)).toBeLessThan(2);
  });
});

async function openFilters(page: Page) {
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  if (await sheet.isVisible()) await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Filters' }).tap();
  await expect(sheet).toBeVisible();
  return sheet;
}

function showButton(sheet: Locator) {
  return sheet.getByRole('button', { name: /^Show [\d,]+ results?$/ });
}

async function resultCount(sheet: Locator) {
  const label = await showButton(sheet).innerText();
  return Number(label.match(/Show ([\d,]+)/)![1].replace(/,/g, ''));
}

async function listedCount(page: Page) {
  const text = await page.getByRole('status').innerText();
  return Number(text.match(/([\d,]+)/)![1].replace(/,/g, ''));
}
