import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

test.describe('Viewer layout and accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  for (const width of [768, 900, 1024, 1440]) {
    test(`timestamps never run under the type badge at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const worstOverlap = await page.evaluate(() => {
        let worst = -Infinity;
        for (const row of document.querySelectorAll('table tbody tr[data-history-row]')) {
          const range = document.createRange();
          range.selectNodeContents(row.children[0]);
          const text = range.getBoundingClientRect();
          const badge = row.children[1].firstElementChild!.getBoundingClientRect();
          worst = Math.max(worst, text.right - badge.left);
        }
        return worst;
      });
      expect(worstOverlap).toBeLessThan(0);
    });
  }

  test('has one main landmark and one level-one heading', async ({ page }) => {
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Browser history');
  });

  test('rows use treegrid semantics for expansion', async ({ page }) => {
    await expect(page.getByRole('treegrid', { name: 'Browser history' })).toBeVisible();
    const first = page.locator('table tbody tr[data-history-row]').first();
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
  });

  test('only one row is a tab stop and arrow keys move it', async ({ page }) => {
    const rows = page.locator('table tbody tr[data-history-row]');
    await expect(rows.locator('xpath=self::*[@tabindex="0"]')).toHaveCount(1);
    await rows.first().focus();
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    await expect(rows.nth(1)).toHaveAttribute('tabindex', '0');
    await expect(rows.first()).toHaveAttribute('tabindex', '-1');
    await expect(rows.locator('xpath=self::*[@tabindex="0"]')).toHaveCount(1);
  });

  test('hides pagination when everything fits on one page', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Next page' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Search history' }).fill('invoice-attachment');
    await expect(page.getByRole('status').filter({ hasText: '1 result' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next page' })).toHaveCount(0);
  });

  test.describe('mobile', () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
    });

    test('shows a page readout instead of numbered buttons', async ({ page }) => {
      await expect(page.getByText('Page 1 of 2')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Page 2' })).toBeHidden();
      for (const name of ['First page', 'Previous page', 'Next page', 'Last page']) {
        const button = page.getByRole('button', { name });
        await expect.poll(async () => (await button.boundingBox())!.width).toBeGreaterThanOrEqual(44);
        await expect.poll(async () => (await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    });

    test('labels the toolbar actions under the result count', async ({ page }) => {
      const row = await page.locator('[data-results-row]').boundingBox();
      for (const name of ['Overview', 'Sessions', 'Filters']) {
        const button = page.getByRole('button', { name, exact: true });
        await expect(button).toContainText(name);
        const box = await button.boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(row!.y);
        expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      }
    });

    test('shows the whole search hint', async ({ page }) => {
      const slack = () =>
        page.locator('#history-search').evaluate((input: HTMLInputElement) => {
          const probe = document.createElement('canvas').getContext('2d');
          const style = getComputedStyle(input);
          probe!.font = `${style.fontSize} ${style.fontFamily}`;
          const hint = probe!.measureText(input.placeholder).width;
          const inner =
            input.getBoundingClientRect().width -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight) -
            parseFloat(style.borderLeftWidth) -
            parseFloat(style.borderRightWidth);
          return inner - hint;
        });
      await expect.poll(slack).toBeGreaterThanOrEqual(0);
    });

    test('keeps the copy button beside its value in the detail sheet', async ({ page }) => {
      await page.locator('article').filter({ hasText: 'Download' }).first().click();
      const sheet = page.getByRole('dialog', { name: 'Row detail' });
      const copy = await sheet.getByRole('button', { name: 'Copy file path' }).boundingBox();
      const label = await sheet.getByText('Saved to', { exact: true }).boundingBox();
      expect(copy!.y).toBeGreaterThan(label!.y - 4);
      expect(copy!.y).toBeLessThan(label!.y + 90);
    });
  });
});
