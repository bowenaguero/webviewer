import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.describe('Viewer presentation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('expanded row leaves out what the row shows and puts actions in one menu', async ({ page }) => {
    const row = page.locator('table tbody tr[data-history-row]').filter({ hasText: 'github.com' }).first();
    await row.click();
    const detail = page.locator('table tbody tr[aria-level="2"]');
    await expect(detail.getByText('Host', { exact: true })).toHaveCount(0);
    await detail.getByRole('button', { name: /^Actions/ }).click();
    await page.getByRole('menuitem', { name: /^Look up github\.com/ }).click();
    await expect(page.getByRole('menuitem', { name: /VirusTotal/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: /Copy URL/ })).toBeVisible();
  });

  test('mobile detail sheet is opaque and shows its fields', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('article').first().click();
    const sheet = page.getByRole('dialog', { name: 'Row detail' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: /^Actions/ }).click();
    const actions = page.getByRole('dialog', { name: 'Actions' });
    await expect(actions.getByRole('link', { name: /VirusTotal/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(actions).toBeHidden();
    await expect(sheet).toBeVisible();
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
