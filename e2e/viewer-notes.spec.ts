import { test, expect, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

const rows = (page: Page) => page.locator('table tbody tr[data-history-row]');

async function annotateFirstRow(page: Page) {
  await rows(page).first().click();
  const notes = page.getByRole('region', { name: 'Notes' });
  await notes.getByRole('button', { name: 'Pin', exact: true }).click();
  await notes.getByRole('button', { name: 'Tag', exact: true }).click();
  await notes.getByRole('textbox', { name: 'Add a tag' }).fill('Suspect');
  await notes.getByRole('textbox', { name: 'Add a tag' }).press('Enter');
  await notes.getByRole('button', { name: 'Done' }).click();
  await notes.getByRole('button', { name: 'Note', exact: true }).click();
  await notes.getByRole('textbox', { name: 'Note' }).fill('Looks like the dropper');
  await notes.getByRole('textbox', { name: 'Note' }).blur();
  return notes;
}

test.describe('Notes and tags', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
  });

  test('pins, tags and notes a row, narrows to it, and survives a reload', async ({ page }) => {
    const first = (await rows(page).first().innerText()).split('\n').join(' ');
    await annotateFirstRow(page);
    await expect(rows(page).first().getByTitle(/Pinned · #suspect · Has a note/)).toBeVisible();

    await page.getByRole('button', { name: 'Filters' }).first().click();
    await page.getByRole('group', { name: 'Notes' }).getByRole('button', { name: 'Pinned' }).click();
    await expect(page).toHaveURL(/mark=pinned/);
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText(first.split(' ')[0]);

    await page.reload();
    await expect(rows(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Remove Pinned only' }).click();
    await expect(page).not.toHaveURL(/mark=/);
    await expect(rows(page).nth(1)).toBeVisible();
  });

  test('downloads a findings report grouped by tag', async ({ page }) => {
    await annotateFirstRow(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('button', { name: /^Export \d+ results?$/ }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Findings report (1)' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^findings-\d{4}-\d{2}-\d{2}\.md$/);
    const text = await (await import('fs/promises')).readFile((await file.path()) as string, 'utf8');
    expect(text).toContain('## suspect (1)');
    expect(text).toContain('> Looks like the dropper');
  });
});
