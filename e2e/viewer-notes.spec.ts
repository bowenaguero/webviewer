import { test, expect, type Page } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad } from './helpers/fixtures';

const rows = (page: Page) => page.locator('table tbody tr[data-history-row]');

async function annotateFirstRow(page: Page) {
  await rows(page).first().click();
  await page.getByRole('button', { name: /^Notes/ }).click();
  const notes = page.getByRole('region', { name: 'Notes' });
  await notes.getByRole('button', { name: 'Pin', exact: true }).click();
  await notes.getByRole('textbox', { name: 'Add a tag' }).fill('Suspect');
  await notes.getByRole('textbox', { name: 'Add a tag' }).press('Enter');
  await notes.getByRole('textbox', { name: 'Note' }).fill('Looks like the dropper');
  await notes.getByRole('textbox', { name: 'Note' }).blur();
  await page.getByRole('button', { name: 'Close notes' }).click();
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

  test('puts notes, tags and chains in every export format', async ({ page }) => {
    await annotateFirstRow(page);
    const fs = await import('fs/promises');
    const save = async (label: string) => {
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.getByRole('button', { name: /^Export \d+ results?$/ }).click();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: label }).click();
      const file = await download;
      return fs.readFile((await file.path()) as string);
    };

    const csv = (await save('CSV')).toString('utf8');
    expect(csv.split('\n')[0]).toBe('time,type,url,title,host,apex,referrer,fileName,filePath,browser,flags,pinned,tags,note,chain');
    expect(csv).toContain(',yes,suspect,Looks like the dropper,');

    const json = JSON.parse((await save('JSON')).toString('utf8'));
    const noted = json.find((record: { note: string }) => record.note);
    expect(noted).toMatchObject({ pinned: true, tags: ['suspect'], note: 'Looks like the dropper' });
    expect(json.some((record: { chain: string[] }) => record.chain.length > 1)).toBe(true);

    const xlsx = await save('XLSX');
    expect(xlsx.subarray(0, 2).toString()).toBe('PK');

    const sqlite = await save('SQLite');
    expect(sqlite.subarray(0, 15).toString()).toBe('SQLite format 3');
    const count = await page.evaluate(async (bytes) => {
      const init = (window as unknown as { initSqlJs?: (o: object) => Promise<{ Database: new (b: Uint8Array) => { exec(q: string): { values: number[][] }[] } }> }).initSqlJs!;
      const SQL = await init({ locateFile: () => '/sql-wasm.wasm' });
      const db = new SQL.Database(new Uint8Array(bytes));
      return db.exec("SELECT COUNT(*) FROM history WHERE pinned = 1 AND tags = 'suspect' AND note <> ''")[0].values[0][0];
    }, [...sqlite]);
    expect(count).toBe(1);
  });
});

async function openSaveDialog(page: Page) {
  await page.getByRole('button', { name: 'Sessions' }).click();
  await page.getByRole('button', { name: /Save this session/ }).click();
  return page.getByRole('dialog', { name: 'Save session' });
}

async function startOver(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.locator('[data-wipe-trigger]').click();
  await page.getByRole('button', { name: 'Start over' }).last().click();
  await expect(page).toHaveURL(/\/$/);
}

async function loadSample(page: Page) {
  await page.goto('/');
  await clearIndexedDB(page);
  await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
  await waitForProcessingComplete(page);
  await waitForTableLoad(page);
}

test.describe('Notes panel on a phone', () => {
  test('keeps the row sheet open after the panel closes and takes multi-line notes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await clearIndexedDB(page);
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await waitForProcessingComplete(page);
    await page.waitForSelector('article[data-history-row]');
    await page.locator('article[data-history-row]').first().click();
    const sheet = page.getByRole('dialog', { name: 'Row detail' });
    await sheet.getByRole('button', { name: /^Notes/ }).click();
    const panel = page.getByRole('dialog', { name: 'Notes' });
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Pin', exact: true }).click();
    const note = panel.getByRole('textbox', { name: 'Note' });
    await note.fill('first line');
    await note.press('Enter');
    await note.pressSequentially('second line');
    await expect(note).toHaveValue('first line\nsecond line');
    await panel.getByRole('button', { name: 'Close notes' }).click();
    await expect(panel).toBeHidden();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: /^Actions/ })).toBeVisible();
    await expect(sheet.getByRole('button', { name: /^Notes/ })).toContainText('pinned');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });
});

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
    await dialog.getByRole('button', { name: 'Download a file instead' }).click();
    const saved = await download;
    expect(saved.suggestedFilename()).toMatch(/^investigation-\d{4}-\d{2}-\d{2}\.wvi$/);
    const path = (await saved.path()) as string;

    await startOver(page);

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
    await dialog.getByRole('button', { name: 'Download a file instead' }).click();
    const saved = await download;
    const path = (await saved.path()) as string;

    await startOver(page);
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
    await dialog.getByRole('button', { name: 'Download a file instead' }).click();
    const path = (await (await download).path()) as string;

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByLabel('Open investigation file').setInputFiles(path);
    const confirm = page.getByRole('dialog', { name: 'Open this session?' });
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

test.describe('Saved sessions in the browser', () => {
  test('saves in the browser, keeps it through Start over, and reopens from the start page and pop-out', async ({ page }) => {
    await loadSample(page);
    const total = (await page.getByRole('status').first().innerText()).replace(/\D/g, '');
    await annotateFirstRow(page);

    const dialog = await openSaveDialog(page);
    await dialog.getByRole('textbox', { name: /Name/ }).fill('Case one');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Session saved')).toBeVisible();

    await page.getByRole('button', { name: 'More actions' }).click();
    await page.locator('[data-wipe-trigger]').click();
    await expect(page.getByRole('dialog', { name: /Start over/ })).toContainText('Saved sessions stay.');
    await page.getByRole('button', { name: 'Start over' }).last().click();
    await expect(page).toHaveURL(/\/$/);

    // One click from the start page.
    await page.getByRole('button', { name: /Case one/ }).click();
    await page.waitForURL(/\/viewer/, { timeout: 30000 });
    await waitForTableLoad(page);
    await expect(page.getByRole('status').first()).toContainText(total);
    await expect(rows(page).first().getByTitle(/Pinned · #suspect · Has a note/)).toBeVisible();

    // And from the pop-out, which asks before replacing what is loaded.
    await page.getByRole('button', { name: 'Sessions' }).click();
    await page.getByRole('button', { name: /Case one/ }).click();
    const confirm = page.getByRole('dialog', { name: 'Open this session?' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Cancel' }).click();
  });

  test('renames and deletes on the sessions page', async ({ page }) => {
    await loadSample(page);
    const dialog = await openSaveDialog(page);
    await dialog.getByRole('textbox', { name: /Name/ }).fill('Old name');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Session saved')).toBeVisible();

    await page.goto('/sessions');
    await expect(page.getByText('Old name')).toBeVisible();
    await page.getByRole('button', { name: /Rename/ }).click();
    await page.getByRole('textbox').last().fill('New name');
    await page.keyboard.press('Enter');
    await expect(page.getByText('New name')).toBeVisible();

    await page.getByRole('button', { name: /Delete/ }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('New name')).toHaveCount(0);
  });
});
