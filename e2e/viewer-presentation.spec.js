import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

test.describe('Viewer presentation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('expanded row shows host, referrer, and copy actions', async ({ page }) => {
    await page.locator('table tbody tr[data-history-row]').filter({ hasText: 'github.com' }).first().click();
    const table = page.locator('table');
    await expect(table.getByText('Host', { exact: true })).toBeVisible();
    await expect(table.getByRole('button', { name: 'Filter to host github.com' })).toHaveCount(0);
    await expect(table.getByText(/\d+ in this file/).first()).toBeVisible();
    await expect(table.getByRole('button', { name: 'Copy host github.com' })).toBeVisible();
    await table.getByRole('button', { name: /^Look up / }).click();
    await expect(page.getByRole('menuitem', { name: 'VirusTotal' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(table.locator('tbody').getByText('URL', { exact: true })).toBeVisible();
    await table.getByRole('button', { name: /More details/ }).click();
    await expect(table.locator('tbody').getByText('Host first seen', { exact: true })).toBeVisible();
  });

  test('mobile detail sheet is opaque and shows its fields', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('article').first().click();
    const sheet = page.getByRole('dialog', { name: 'Row detail' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('Host', { exact: true })).toBeVisible();
    await expect(sheet.getByText(/\d+ in this file/).first()).toBeVisible();
    await sheet.getByRole('button', { name: /^Look up / }).click();
    await expect(page.getByRole('menuitem', { name: 'VirusTotal' })).toBeVisible();
    await page.keyboard.press('Escape');
    const background = await sheet.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(background).not.toBe('transparent');
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('mobile filters sheet is opaque and lists the controls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Filters' }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('Event type', { exact: true })).toBeVisible();
    await expect(sheet.getByRole('switch', { name: 'Rare hosts only' })).toBeVisible();
    const background = await sheet.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(background).not.toBe('transparent');
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await page.getByRole('button', { name: 'View settings' }).click();
    await expect(page.getByRole('group', { name: 'Time zone' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Row density' })).toBeVisible();
  });
});
