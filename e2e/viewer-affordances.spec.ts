import { test, expect, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.describe('Control names', () => {
  test('icon-only buttons on the upload page have an accessible name', async ({ page }) => {
    await page.goto('/');
    await expectNamedIconButtons(page);
  });

  test('icon-only buttons in the viewer have an accessible name', async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
    await expectNamedIconButtons(page);

    await page.locator('table tbody tr[data-history-row]').first().click();
    await expectNamedIconButtons(page);

    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await expectNamedIconButtons(page);

    await page.getByRole('banner').getByRole('button', { name: 'Getting started' }).click();
    await expectNamedIconButtons(page);
  });
});

async function expectNamedIconButtons(page: Page) {
  const unnamed = await page.locator('button').evaluateAll((buttons: HTMLElement[]) =>
    buttons
      .filter((button) => {
        const text = (button.innerText || '').replace(/\s+/g, ' ').trim();
        const name = button.getAttribute('aria-label') || button.getAttribute('aria-labelledby');
        return !text && !name;
      })
      .map((button) => button.outerHTML.slice(0, 200)),
  );
  expect(unnamed).toEqual([]);
}
