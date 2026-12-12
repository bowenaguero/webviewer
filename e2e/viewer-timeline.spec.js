import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures.js';

async function loadViewer(page) {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);
}

async function dragAcross(page, from, to) {
  const box = await page.locator('[data-timeline-chart]').boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * from, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * ((from + to) / 2), y, { steps: 4 });
  await page.mouse.move(box.x + box.width * to, y, { steps: 4 });
  await page.mouse.up();
}

test.describe('Activity timeline', () => {
  test.beforeEach(async ({ page }) => {
    await loadViewer(page);
  });

  test('shows a short hint and total, with the rest behind Details', async ({ page }) => {
    const section = page.getByRole('region', { name: 'Activity over time' });
    await expect(section.locator('[data-timeline-total]')).toContainText(/\d+ events?/);
    await expect(section.locator('[data-timeline-readout]')).toHaveText('Drag across the chart to show only that time');
    await expect(section.locator('[data-timeline-details]')).toHaveCount(0);

    await section.getByRole('button', { name: 'Details' }).click();
    const details = section.locator('[data-timeline-details]');
    await expect(details).toContainText('Each bar');
    await expect(details).toContainText('Times shown in');
    await expect(details).toContainText('Busiest');
  });

  test('dragging narrows the results to a time range and the chip clears it', async ({ page }) => {
    const total = await page.getByRole('status').filter({ hasText: /results?$/ }).first().textContent();
    await dragAcross(page, 0.1, 0.5);

    await expect(page).toHaveURL(/win=\d+-\d+/);
    const chip = page.getByRole('button', { name: /^Remove Time / });
    await expect(chip).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /results?$/ }).first()).not.toHaveText(total);

    await chip.click();
    await expect(page).not.toHaveURL(/win=/);
    await expect(page.getByRole('status').filter({ hasText: /results?$/ }).first()).toHaveText(total);
  });

  test('keeps the other filters when selecting a range', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Search history' }).fill('host:github.com');
    await expect(page.getByRole('button', { name: 'Remove Host: github.com' })).toBeVisible();
    await dragAcross(page, 0, 1);
    await expect(page).toHaveURL(/win=/);
    await expect(page).toHaveURL(/github\.com/);
  });

  test('works from the keyboard', async ({ page }) => {
    await page.locator('[data-timeline-chart]').focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(page.locator('[data-timeline-readout]').filter({ hasText: /UTC/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/win=\d+-\d+/);
  });

  test('can be hidden', async ({ page }) => {
    const toggle = page.getByRole('button', { name: 'Hide chart' });
    await toggle.click();
    await expect(page.locator('[data-timeline-chart]')).toBeHidden();
    await page.getByRole('button', { name: 'Show chart' }).click();
    await expect(page.locator('[data-timeline-chart]')).toBeVisible();
  });

  test('shows everything around an event and can undo it', async ({ page }) => {
    await page.getByRole('textbox', { name: 'Search history' }).fill('host:github.com');
    await expect(page.getByRole('button', { name: 'Remove Host: github.com' })).toBeVisible();
    await page.locator('table tbody tr[data-history-row]').first().click();
    await page.getByRole('button', { name: /Around this time/ }).click();
    await page.getByRole('menuitem', { name: '±5 min' }).click();

    await expect(page).toHaveURL(/win=\d+-\d+/);
    await expect(page).not.toHaveURL(/github\.com/);
    await expect(page.getByRole('button', { name: /^Remove Time / })).toBeVisible();

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page).not.toHaveURL(/win=/);
    await expect(page).toHaveURL(/github\.com/);
  });
});
