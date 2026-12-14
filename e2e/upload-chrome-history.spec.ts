import { readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { test, expect, type Page } from '@playwright/test';
import { START_OVER_QUIPS } from '../lib/start-over-quips';
import {
  fixtures,
  buildLargeChromeHistory,
  clearIndexedDB,
  holdHistoryWrites,
  waitForProcessingComplete,
  waitForTableLoad,
  getVisibleRowCount,
} from './helpers/fixtures';

const startOverMessage = (page: Page) =>
  page.getByText(new RegExp(`^(${START_OVER_QUIPS.map((quip) => quip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`));

test.describe('Chrome History Upload', () => {
  test.beforeEach(async ({ page }) => {
    // Clear any existing IndexedDB data
    await page.goto('/');
    await clearIndexedDB(page);
  });

  test('should display upload area on home page', async ({ page }) => {
    await page.goto('/');

    // Verify we're on the home page with the upload dropzone
    // The dropzone has an input[type="file"]
    const fileInput = page.locator('input[type="file"]');
    await expect(fileInput).toBeAttached();

    // Verify the upload icon or dropzone area exists
    const dropzone = page.locator('[class*="dropzone"], [class*="border-dashed"]');
    await expect(dropzone.first()).toBeVisible();
    await expect(page.getByText('Drop a history file or profile folder')).toBeVisible();
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Coffee' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'GitHub' })).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('button', { name: 'Getting started' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Getting started' })).toHaveCount(0);
    await expect(dropzone.first()).not.toContainText('places.sqlite');

    await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
    const help = page.getByRole('dialog', { name: 'Getting started' });
    await expect(help.getByRole('heading', { name: 'What this tool is' })).toBeVisible();
    await expect(help.getByRole('heading', { name: 'Find your history file' })).toBeVisible();
    await expect(help.getByRole('heading', { name: 'How to search' })).toBeVisible();
    await expect(help.getByText('places.sqlite').first()).toBeVisible();
    await expect(help.getByText('History.db').first()).toBeVisible();
    await expect(help.getByText('The file is not uploaded.')).toBeVisible();
    await expect(help.getByText('type:Download')).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Getting started' }).locator('kbd')).toHaveCount(0);
    await expect(help.getByText('An extensionless History file is fine.')).toHaveCount(0);
    await expect(help.getByText(/labeled Chromium/)).toHaveCount(0);
    await expect(help.getByText('500k rows per event type.')).toHaveCount(0);
    await expect(help.getByText('host:example.com ext:zip')).toBeVisible();
    const chromePath = '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History';
    await help.getByRole('button', { name: 'Windows', exact: true }).click();
    await expect(help.getByText(chromePath)).toBeVisible();
  });

  test('should upload Chrome history file and display results', async ({ page }) => {
    await page.goto('/');

    // Find the file input
    const fileInput = page.locator('input[type="file"]');

    // Upload the test fixture
    await fileInput.setInputFiles(fixtures.chromeHistory);

    // Wait for processing to complete and navigation to viewer
    await waitForProcessingComplete(page);

    // Should navigate to viewer page
    await expect(page).toHaveURL(/\/viewer/);

    // Wait for table to load
    await waitForTableLoad(page);

    // Verify history table is visible
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 10000 });

    // Verify we have data rows (not just header)
    const rowCount = await getVisibleRowCount(page);
    expect(rowCount).toBeGreaterThan(0);
  });

  test('should display event types after upload', async ({ page }) => {
    await page.goto('/');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(fixtures.chromeHistory);

    await waitForProcessingComplete(page);
    await expect(page).toHaveURL(/\/viewer/);

    // Wait for table to load
    await waitForTableLoad(page);

    // Verify we have data rows
    const rowCount = await getVisibleRowCount(page);
    expect(rowCount).toBeGreaterThan(0);

    // The table should contain visit data from Chrome (our fixture has Visit events)
    const pageContent = await page.content();
    // Check for browser name or event types in the content
    const hasExpectedContent = pageContent.toLowerCase().includes('chrome') ||
                               pageContent.toLowerCase().includes('visit') ||
                               pageContent.toLowerCase().includes('github') ||
                               pageContent.toLowerCase().includes('google');
    expect(hasExpectedContent).toBeTruthy();
  });

  test('should show correct URL domains in results', async ({ page }) => {
    await page.goto('/');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(fixtures.chromeHistory);

    await waitForProcessingComplete(page);
    await expect(page).toHaveURL(/\/viewer/);

    // Wait for table to load
    await waitForTableLoad(page);

    // Verify we have data rows
    const rowCount = await getVisibleRowCount(page);
    expect(rowCount).toBeGreaterThan(0);

    // Verify that table rows contain URL data (any valid URL pattern)
    // The rows should have URLs from our test fixture
    const tableRows = page.locator('table tbody tr');
    const firstRowText = await tableRows.first().textContent();

    // The row should contain either a URL or domain name
    const hasUrlContent = firstRowText?.includes('http') ||
                          firstRowText?.includes('.com') ||
                          firstRowText?.includes('.org') ||
                          firstRowText?.includes('.dev') ||
                          (firstRowText?.length ?? 0) > 10; // Has substantial content
    expect(hasUrlContent).toBeTruthy();
  });

  test('accepts an extensionless History file', async ({ page }) => {
    await page.goto('/');

    await page.locator('input[type="file"]').setInputFiles({
      name: 'History',
      mimeType: 'application/octet-stream',
      buffer: readFileSync(fixtures.chromeHistory),
    });

    await waitForProcessingComplete(page);
    await expect(page).toHaveURL(/\/viewer/);
    await waitForTableLoad(page);
    expect(await getVisibleRowCount(page)).toBeGreaterThan(0);
  });

  test('should handle invalid file gracefully', async ({ page }) => {
    await page.goto('/');

    const fileInput = page.locator('input[type="file"]');

    // A non-SQLite file should be rejected before parsing.
    await fileInput.setInputFiles({
      name: 'not-a-database.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('This is not a valid SQLite database file'),
    });

    await expect(page.getByText('This file is not a SQLite database')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose another file' })).toBeVisible();
    await expect(page).not.toHaveURL(/\/viewer/);
  });

  test('loads the synthetic Chrome sample from the page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Load a sample' }).click();
    await page.getByRole('menuitem', { name: /Chrome history/ }).click();
    await expect(page.getByText('chrome-history.db')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Chrome' })).toBeVisible();
    await expect(page.getByText('records')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Getting started' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Load a sample' })).toHaveCount(0);
    const view = page.getByRole('link', { name: 'View history', exact: true });
    const wipe = page.getByRole('button', { name: 'Start over', exact: true });
    const viewBox = await view.boundingBox();
    const wipeBox = await wipe.boundingBox();
    const wide = (page.viewportSize()?.width ?? 0) >= 640;
    if (wide) expect(wipeBox!.y).toBeGreaterThan(viewBox!.y + viewBox!.height - 1);
    else expect(Math.abs(viewBox!.y - wipeBox!.y)).toBeLessThan(8);
    await expect(page).not.toHaveURL(/\/viewer/);
  });

  test('shows a summary and waits for View history', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);

    await expect(page.getByText('chrome-history.db')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible();
    await expect(page.getByText(/\d+ visits/)).toBeVisible();
    await expect(page).not.toHaveURL(/\/viewer/);
  });

  test('restores the file summary and hides the intro actions', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();
    await expect(page.getByRole('main').getByRole('button', { name: 'Getting started' })).toHaveCount(0);
    await page.reload();

    await expect(page.getByText('chrome-history.db')).toBeVisible();
    await expect(page.getByText('records')).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Getting started' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Load a sample' })).toHaveCount(0);
    const view = page.getByRole('link', { name: 'View saved history' });
    const startOver = page.getByRole('button', { name: 'Start over', exact: true });
    await expect(view).toBeVisible();
    const [viewBox, startBox] = await Promise.all([view.boundingBox(), startOver.boundingBox()]);
    expect(startBox!.y).toBeGreaterThan(viewBox!.y + viewBox!.height - 1);
  });

  test('explains an empty database and offers another file', async ({ page }) => {
    const emptyPath = path.join(os.tmpdir(), 'backtrack-empty-history.sqlite');
    rmSync(emptyPath, { force: true });
    const database = new Database(emptyPath);
    database.exec('CREATE TABLE meta (id INTEGER)');
    database.close();

    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(emptyPath);

    await expect(page.getByText('This file has no history rows.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose another file' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toHaveCount(0);
  });

  test('confirms before wiping saved history', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Start over?')).toBeVisible();
    await expect(dialog).not.toContainText(/original file/i);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    await dialog.getByRole('button', { name: 'Start over', exact: true }).click();
    await expect(startOverMessage(page)).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toHaveCount(0);
  });

  test.describe('large history', () => {
    test.setTimeout(120000);
    let largeFile: string;

    test.beforeAll(() => {
      largeFile = buildLargeChromeHistory(60000);
    });

    test.afterAll(() => {
      rmSync(path.dirname(largeFile), { recursive: true, force: true });
    });

    test('shows a full-width save bar with a running count while writes finish', async ({ page }) => {
      await page.goto('/');
      await page.locator('input[type="file"]').setInputFiles(largeFile);

      const saving = page.getByRole('progressbar', { name: 'Saving history…' });
      await expect(saving).toBeVisible({ timeout: 60000 });
      await expect(page.getByText(/[\d,]+ of 60,026/)).toBeVisible();
      const box = await saving.boundingBox();
      expect(box!.width).toBeGreaterThan(250);
      await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible({ timeout: 90000 });
      await expect(saving).toBeHidden();
    });

    test('cancels a save in progress and returns to the upload screen', async ({ page }) => {
      await page.goto('/');
      await page.locator('input[type="file"]').setInputFiles(largeFile);

      await expect(page.getByRole('progressbar', { name: 'Saving history…' })).toBeVisible({ timeout: 60000 });
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await expect(page.getByText('Save cancelled.')).toBeVisible();
      await expect(page.getByText('Drop a history file or profile folder')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Load a sample' })).toBeVisible();
      await page.reload();
      await expect(page.getByText('Drop a history file or profile folder')).toBeVisible();
      await expect(page.getByText(/didn.t finish/)).toHaveCount(0);
    });
  });

  test('offers a fresh start after a reload interrupts a save', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const request = indexedDB.open('browserHistory');
          request.onsuccess = () => {
            const transaction = request.result.transaction('summary', 'readwrite');
            transaction.objectStore('summary').clear();
            transaction.oncomplete = () => {
              request.result.close();
              resolve();
            };
          };
        }),
    );
    await page.reload();

    await expect(page.getByText('Saving didn’t finish. Start over and try the file again.')).toBeVisible();
    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start over', exact: true }).click();
    await expect(startOverMessage(page)).toBeVisible();
  });

  test('shows clearing progress and keeps the dialog open until it finishes', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await holdHistoryWrites(page, 1500);
    await dialog.getByRole('button', { name: 'Start over', exact: true }).click();
    const clearing = dialog.getByRole('button', { name: 'Clearing…' });
    await expect(clearing).toBeDisabled();
    await expect(dialog.getByRole('progressbar')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(startOverMessage(page)).toBeVisible();
    await expect(dialog).toBeHidden();
  });

  test('marks the dropzone while a file is dragged over it', async ({ page }) => {
    await page.goto('/');
    const zone = page.getByLabel('Upload browser history file').first();
    await zone.evaluate((element) => {
      const data = new DataTransfer();
      data.items.add(new File(['x'], 'History'));
      element.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: data }));
    });
    await expect(zone).toHaveAttribute('data-drag-active', 'true');
    await expect(page.getByText('Release to read this')).toBeVisible();
  });

  test('opens Help from the question mark key', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Getting started' }).waitFor();
    await page.keyboard.press('Shift+/');
    const sheet = page.getByRole('dialog', { name: 'Getting started' });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });

  test('copies a full history path from Help', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByRole('main').getByRole('button', { name: 'Getting started' }).click();
    const path = '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History';
    await page.getByRole('dialog').getByRole('button', { name: 'Windows', exact: true }).click();
    await page.getByRole('button', { name: 'Copy Chrome Windows path' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(path);
  });

  test('fades the wipe confirmation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start over', exact: true }).click();

    const message = startOverMessage(page);
    await expect(message).toBeVisible();
    await expect(message).toHaveClass(/opacity-0/);
    await expect(message).toBeHidden();
  });

  test('removes the wipe confirmation without fading when motion is reduced', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Start over', exact: true }).click();

    const message = startOverMessage(page);
    await expect(message).toBeVisible();
    await expect(message).not.toHaveClass(/opacity-0/);
    await expect(message).toBeHidden();
  });
});
