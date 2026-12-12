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

async function openSaveDialog(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('button', { name: 'Investigation', exact: true }).click();
  await page.getByRole('button', { name: 'Save to a file' }).click();
  return page.getByRole('dialog', { name: 'Save investigation' });
}

async function loadSample(page: Page) {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);
}

test.describe('Saved investigations', () => {
  test('saves notes, indicators and filters, then opens them against another file', async ({ page }) => {
    await loadSample(page);
    await annotateFirstRow(page);
    await page.getByRole('button', { name: /Match IOCs/ }).click();
    await page.getByRole('textbox', { name: /Paste your list|Replace your list/ }).fill('evil.example');
    await page.getByRole('button', { name: /Match this history|Replace list and match/ }).click();
    await page.getByRole('button', { name: 'Close IOC matching' }).click();

    const dialog = await openSaveDialog(page);
    await expect(dialog).toContainText('1 note');
    await expect(dialog).toContainText('1 indicator');
    await dialog.getByRole('checkbox', { name: /Include the history/ }).uncheck();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    const saved = await download;
    expect(saved.suggestedFilename()).toMatch(/^investigation-\d{4}-\d{2}-\d{2}\.json$/);
    const path = (await saved.path()) as string;
    await expect(page.getByText('Investigation saved')).toBeVisible();

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.locator('[data-wipe-trigger]').click();
    await page.getByRole('button', { name: 'Start over' }).last().click();
    await expect(page).toHaveURL(/\/$/);

    await clearIndexedDB(page);
    await page.reload();
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await waitForTableLoad(page);
    await expect(rows(page).first().getByTitle(/Pinned/)).toHaveCount(0);

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByLabel('Open investigation file').setInputFiles(path);
    await expect(page.getByText(/Loaded 1 note, 1 indicator\. 1 of 1 match events in this file\./)).toBeVisible();
    await expect(rows(page).first().getByTitle(/Pinned · #suspect · Has a note/)).toBeVisible();
    await page.getByRole('button', { name: /Match IOCs/ }).click();
    await expect(page.getByText('1 indicator loaded')).toBeVisible();
  });

  test('saves the history too, and restores it without the original file', async ({ page }) => {
    await loadSample(page);
    const total = (await page.getByRole('status').first().innerText()).replace(/\D/g, '');
    await annotateFirstRow(page);

    const dialog = await openSaveDialog(page);
    await expect(dialog.getByRole('checkbox', { name: /Include the history/ })).toBeChecked();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    const saved = await download;
    expect(saved.suggestedFilename()).toMatch(/^investigation-\d{4}-\d{2}-\d{2}\.wvi$/);
    const path = (await saved.path()) as string;

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.locator('[data-wipe-trigger]').click();
    await page.getByRole('button', { name: 'Start over' }).last().click();
    await expect(page).toHaveURL(/\/$/);
    await clearIndexedDB(page);
    await page.reload();

    await page.locator('input[type="file"]').setInputFiles(path);
    await expect(page.getByText(new RegExp(`Loaded ${Number(total).toLocaleString()} events, 1 note`))).toBeVisible({ timeout: 20000 });
    await page.getByRole('link', { name: /View (saved )?history/ }).click();
    await waitForTableLoad(page);
    await expect(page.getByRole('status').first()).toContainText(total);
    await expect(rows(page).first().getByTitle(/Pinned · #suspect · Has a note/)).toBeVisible();
  });

  test('asks before a saved history replaces the one that is loaded', async ({ page }) => {
    await loadSample(page);
    const dialog = await openSaveDialog(page);
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    const path = (await (await download).path()) as string;

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByLabel('Open investigation file').setInputFiles(path);
    const confirm = page.getByRole('dialog', { name: 'Open this investigation?' });
    await expect(confirm).toContainText('Opening it replaces the history loaded now.');
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toBeHidden();
  });

  test('explains a file that is not an investigation', async ({ page }) => {
    await loadSample(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByLabel('Open investigation file').setInputFiles({
      name: 'other.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":1}'),
    });
    await expect(page.getByText('This is not a saved investigation.')).toBeVisible();
  });
});
