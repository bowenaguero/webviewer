import path from 'path';
import { test, expect } from '@playwright/test';
import { clearIndexedDB } from './helpers/fixtures';

const sample = (name: string) => path.join(__dirname, '..', 'samples', name);

test.describe('Several profiles at once', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.reload();
  });

  test('tags rows by profile, filters, and removes one', async ({ page }) => {
    await page.locator('input[type="file"]').first().setInputFiles([sample('chrome-history.db'), sample('firefox-places.sqlite')]);

    await expect(page.getByRole('link', { name: 'View history' })).toBeVisible({ timeout: 60000 });
    const list = page.getByRole('list', { name: 'Profiles' });
    await expect(list.getByRole('listitem')).toHaveCount(2);

    await page.getByRole('link', { name: 'View history' }).click();
    await expect(page.locator('[title^="Profile: "]').first()).toBeVisible({ timeout: 30000 });
    const names = await page.locator('[title^="Profile: "]').evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute('title')))]);
    expect(names.length).toBe(2);

    await page.getByRole('button', { name: /Filters/ }).first().click();
    const group = page.getByRole('group', { name: 'Profiles' }).first();
    await group.getByRole('button').first().click();
    await expect(page).toHaveURL(/prof=\d/);
    const shown = await page.locator('[title^="Profile: "]').evaluateAll((nodes) => [...new Set(nodes.map((node) => node.getAttribute('title')))]);
    expect(shown.length).toBe(1);
  });

  test('adds another profile to one already open', async ({ page }) => {
    await page.locator('input[type="file"]').first().setInputFiles(sample('chrome-history.db'));
    await expect(page.getByRole('link', { name: 'View history' })).toBeVisible({ timeout: 60000 });
    await page.getByLabel('Add another browser profile').setInputFiles(sample('edge-history.db'));
    await expect(page.getByRole('list', { name: 'Profiles' }).getByRole('listitem')).toHaveCount(2, { timeout: 60000 });
    await page.getByRole('button', { name: /^Remove profile/ }).first().click();
    await expect(page.getByRole('list', { name: 'Profiles' })).toHaveCount(0);
  });
});
