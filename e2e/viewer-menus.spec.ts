import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.describe('Viewer menus dismiss', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  const menus = [
    { name: 'View settings' },
    { name: /^Date range/ },
    { name: /per page/ },
    { name: 'More actions' },
    { name: 'Sessions' },
  ];

  for (const { name } of menus) {
    test(`closes ${String(name)} on an outside press and on Escape`, async ({ page }) => {
      const trigger = page.getByRole('button', { name }).first();
      await trigger.click();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await page.locator('[role=status]').first().click();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await trigger.click();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
  }

  test('returns focus to the date range button when Escape closes it from a field', async ({ page }) => {
    const trigger = page.getByRole('button', { name: /^Date range/ });
    await trigger.click();
    await page.getByRole('button', { name: 'Custom' }).click();
    await page.getByRole('textbox', { name: 'From', exact: true }).focus();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('closes the filters popover on an outside press', async ({ page, isMobile }) => {
    test.skip(Boolean(isMobile), 'Filters are a bottom sheet on a phone');
    const trigger = page.getByRole('button', { name: 'Filters' }).first();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.locator('[role=status]').first().click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('opening one menu closes another', async ({ page }) => {
    const settings = page.getByRole('button', { name: 'View settings' });
    const range = page.getByRole('button', { name: /^Date range/ });
    await settings.click();
    await range.click();
    await expect(settings).toHaveAttribute('aria-expanded', 'false');
    await expect(range).toHaveAttribute('aria-expanded', 'true');
  });
});
