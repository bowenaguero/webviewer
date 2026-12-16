import { test, expect, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

async function saveAs(page: Page, file: string, name: string) {
  await page.goto('/');
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);
  await page.getByRole('button', { name: 'Sessions' }).click();
  await page.getByRole('button', { name: /Save this session/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Save session' });
  await dialog.getByRole('textbox', { name: /Name/ }).fill(name);
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Session saved')).toBeVisible();
}

async function startOver(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.locator('[data-wipe-trigger]').click();
  await page.getByRole('button', { name: 'Start over' }).last().click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('Several saved sessions as profiles', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.reload();
    await saveAs(page, fixtures.chromeHistory, 'Maria laptop');
    await startOver(page);
    await saveAs(page, fixtures.firefoxPlaces, 'Dev box');
    await startOver(page);
  });

  test('ticks two sessions, opens them together, filters and removes one', async ({ page }) => {
    await page.goto('/sessions');
    await page.getByRole('checkbox', { name: 'Select Maria laptop' }).click();
    await page.getByRole('checkbox', { name: 'Select Dev box' }).click();
    await expect(page.getByText('2 selected')).toBeVisible();
    await page.getByRole('button', { name: 'Open together' }).click();
    await page.waitForURL(/\/viewer/, { timeout: 30000 });
    await waitForTableLoad(page);

    const strip = page.getByRole('group', { name: 'Profiles' });
    await expect(strip.getByRole('button', { name: /Maria laptop/ }).first()).toBeVisible();
    await expect(strip.getByRole('button', { name: /Dev box/ }).first()).toBeVisible();
    const marked = await page.locator('table tbody tr[data-history-row] td[title^="Profile: "]').evaluateAll((cells) => [...new Set(cells.map((cell) => cell.getAttribute('title')))]);
    expect(marked.length).toBe(2);

    await strip.getByRole('button', { name: /Dev box/ }).first().click();
    await expect(page).toHaveURL(/prof=1/);
    const only = await page.locator('table tbody tr[data-history-row] td[title^="Profile: "]').evaluateAll((cells) => [...new Set(cells.map((cell) => cell.getAttribute('title')))]);
    expect(only).toEqual(['Profile: Dev box']);

    await strip.getByRole('button', { name: /Remove Dev box/ }).click();
    await waitForTableLoad(page);
    await expect(page.getByRole('group', { name: 'Profiles' })).toHaveCount(0);
  });

  test('adds a saved session to the one that is open', async ({ page }) => {
    await page.getByRole('button', { name: /Maria laptop/ }).click();
    await page.waitForURL(/\/viewer/, { timeout: 30000 });
    await waitForTableLoad(page);
    await expect(page.getByRole('group', { name: 'Profiles' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Sessions' }).click();
    await page.getByRole('button', { name: 'Add to view' }).first().click();
    await waitForTableLoad(page);
    const strip = page.getByRole('group', { name: 'Profiles' });
    await expect(strip.getByRole('button', { name: /Maria laptop/ }).first()).toBeVisible({ timeout: 30000 });
    await expect(strip.getByRole('button', { name: /Dev box/ }).first()).toBeVisible();
  });

  test('keeps the profiles when the combined view is saved and opened again', async ({ page }) => {
    await page.goto('/sessions');
    await page.getByRole('checkbox', { name: 'Select Maria laptop' }).click();
    await page.getByRole('checkbox', { name: 'Select Dev box' }).click();
    await page.getByRole('button', { name: 'Open together' }).click();
    await page.waitForURL(/\/viewer/, { timeout: 30000 });
    await waitForTableLoad(page);

    await page.getByRole('button', { name: 'Sessions' }).click();
    await page.getByRole('button', { name: /Save this session/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Save session' });
    await dialog.getByRole('textbox', { name: /Name/ }).fill('Whole case');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Session saved')).toBeVisible();
    await startOver(page);

    await page.getByRole('button', { name: /Whole case/ }).click();
    await page.waitForURL(/\/viewer/, { timeout: 30000 });
    await waitForTableLoad(page);
    const strip = page.getByRole('group', { name: 'Profiles' });
    await expect(strip.getByRole('button', { name: /Maria laptop/ }).first()).toBeVisible();
    await expect(strip.getByRole('button', { name: /Dev box/ }).first()).toBeVisible();
  });
});
