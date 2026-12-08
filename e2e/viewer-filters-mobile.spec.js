import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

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
    const sheet = await openFilters(page);
    await expect(sheet.getByRole('button', { name: 'Show 24 results' })).toBeVisible();

    await sheet.getByRole('button', { name: 'Local' }).tap();
    await sheet.getByRole('button', { name: 'Show 24 results' }).tap();
    await expect(sheet).toBeHidden();
    await expect(page.locator('article').first()).toContainText('EST');
    await expect(page.locator('article').first()).not.toContainText('UTC');

    await openFilters(page);
    await sheet.getByRole('button', { name: 'UTC' }).tap();
    const beforeSort = await page.locator('article').first().innerText();
    await sheet.getByRole('button', { name: 'Oldest' }).tap();
    await sheet.getByRole('button', { name: 'Show 24 results' }).tap();
    await expect(page.locator('article').first()).not.toHaveText(beforeSort);

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Show 50 rows per page' }).tap();
    await sheet.getByRole('button', { name: 'Show 24 results' }).tap();
    await expect(page.locator('article')).toHaveCount(24);

    await openFilters(page);
    await sheet.getByRole('button', { name: '7d' }).tap();
    await expect(showButton(sheet)).not.toHaveText('Show 24 results');
    const weekCount = await resultCount(sheet);
    expect(weekCount).toBeGreaterThan(0);
    expect(weekCount).toBeLessThan(24);

    const newestDay = await sheet.getByLabel('To').inputValue();
    await sheet.getByLabel('From').tap();
    await sheet.getByLabel('From').fill(newestDay);
    await sheet.getByLabel('To').tap();
    await sheet.getByLabel('To').fill(newestDay);
    await expect.poll(() => resultCount(sheet)).toBeLessThan(weekCount);
    const dayCount = await resultCount(sheet);
    expect(dayCount).toBeGreaterThan(0);

    await sheet.getByRole('button', { name: 'All' }).tap();
    await expect(sheet.getByRole('button', { name: 'Show 24 results' })).toBeVisible();

    await sheet.getByRole('button', { name: 'Download', exact: true }).tap();
    await expect(sheet.getByRole('button', { name: 'Show 2 results' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Show 2 results' }).tap();
    await expect(page.locator('article').filter({ hasText: 'invoice-attachment.zip' }).first()).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'Technology - BBC News' })).toHaveCount(0);

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Download', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Visit', exact: true }).tap();
    await expect(showButton(sheet)).not.toHaveText('Show 24 results');
    await showButton(sheet).tap();
    await expect(page.locator('article').filter({ hasText: 'Technology - BBC News' }).first()).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'invoice-attachment.zip' })).toHaveCount(0);

    await openFilters(page);
    await sheet.getByRole('button', { name: 'Visit', exact: true }).tap();
    await sheet.getByRole('button', { name: 'Keyword', exact: true }).tap();
    await expect(showButton(sheet)).not.toHaveText('Show 24 results');
    const keywordCount = await resultCount(sheet);
    expect(keywordCount).toBeGreaterThan(0);

    await sheet.getByRole('button', { name: 'Keyword', exact: true }).tap();
    await sheet.getByRole('switch', { name: 'Seen once' }).tap();
    await expect.poll(() => resultCount(sheet)).not.toBe(24);
    expect(await resultCount(sheet)).toBeGreaterThan(0);

    await sheet.getByRole('button', { name: 'Reset filters' }).tap();
    await expect(sheet.getByRole('button', { name: 'UTC', pressed: true })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Newest', pressed: true })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Show 15 rows per page', pressed: true })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'All', pressed: true })).toBeVisible();
    await expect(sheet.getByRole('switch', { name: 'Seen once' })).toHaveAttribute('aria-checked', 'false');
    await expect(sheet.getByRole('button', { name: 'Show 24 results' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Show 24 results' }).tap();
    await expect(sheet).toBeHidden();
    await expect(page.locator('article')).toHaveCount(15);
    await expect(page.locator('article').first()).toContainText('UTC');
  });
});

async function openFilters(page) {
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  if (await sheet.isVisible()) await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: 'Filters' }).tap();
  await expect(sheet).toBeVisible();
  return sheet;
}

function showButton(sheet) {
  return sheet.getByRole('button', { name: /^Show [\d,]+ results?$/ });
}

async function resultCount(sheet) {
  const label = await showButton(sheet).innerText();
  return Number(label.match(/Show ([\d,]+)/)[1].replace(/,/g, ''));
}
