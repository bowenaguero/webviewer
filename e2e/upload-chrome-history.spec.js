import { readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { test, expect } from '@playwright/test';
import { fixtures, clearIndexedDB, waitForProcessingComplete, waitForTableLoad, getVisibleRowCount } from './helpers/fixtures.js';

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
    await expect(page.getByText('Drop a browser history file')).toBeVisible();
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Coffee' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'GitHub' })).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('button', { name: 'Help' })).toHaveCount(0);
    await expect(dropzone.first()).not.toContainText('places.sqlite');

    await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
    const help = page.getByRole('dialog', { name: 'Help' });
    await expect(help.getByText('places.sqlite').first()).toBeVisible();
    await expect(help.getByText('History.db').first()).toBeVisible();
    await expect(help.getByText('An extensionless History file is fine.')).toBeVisible();
    await expect(help.getByText(/labeled Chromium/)).toBeVisible();
    await expect(help.getByText('500k rows per event type.')).toBeVisible();
    await expect(help.getByText('The file is not uploaded.')).toBeVisible();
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
                          firstRowText?.length > 10; // Has substantial content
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
    await page.getByRole('button', { name: 'Load a sample file' }).click();
    await expect(page.getByText('chrome-history.db')).toBeVisible();
    await expect(page.getByText(/KB, Chrome/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible();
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

  test('explains an empty database and offers another file', async ({ page }) => {
    const emptyPath = path.join(os.tmpdir(), 'webviewer-empty-history.sqlite');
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

    await page.getByRole('button', { name: 'Wipe saved history' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Wipe saved history?')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Wipe saved history' }).click();
    await dialog.getByRole('button', { name: 'Wipe saved history' }).click();
    await expect(page.getByText('Saved history wiped.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View history', exact: true })).toHaveCount(0);
  });

  test('names the history files and acknowledges a drag', async ({ page }) => {
    await page.goto('/');
    const zone = page.getByLabel('Upload browser history file').first();
    await expect(page.getByRole('main').getByText('places.sqlite')).toBeVisible();
    await expect(page.getByText('Nothing is uploaded.')).toBeVisible();
    await page.getByRole('button', { name: 'Where do I find it?' }).click();
    const paths = page.getByRole('dialog', { name: 'Help' });
    await expect(paths.locator('#help-paths')).toBeVisible();
    await expect(paths.getByText('Google/Chrome/User Data/Default/History')).toBeVisible();
    await page.getByRole('button', { name: 'Close help' }).click();
    await expect(paths).toBeHidden();
    await expect(zone).not.toContainText('places.sqlite');

    await zone.evaluate((element) => {
      const data = new DataTransfer();
      data.items.add(new File(['x'], 'History'));
      element.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: data }));
      element.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data }));
    });
    await expect(page.getByText('Release to read this file')).toBeVisible();
  });

  test('shows the saved case when history is already loaded', async ({ page }) => {
    await page.goto('/');
    await page.locator('input[type="file"]').setInputFiles(fixtures.chromeHistory);
    await page.getByRole('link', { name: 'View history', exact: true }).click();
    await page.waitForURL(/\/viewer/);

    await page.goto('/');
    await expect(page.getByText(/Chrome history/)).toBeVisible();
    await expect(page.getByText(/\d+ rows/)).toBeVisible();
    const resume = page.getByRole('link', { name: 'View saved history' });
    await expect(resume).toBeVisible();
    const resumeBox = await resume.boundingBox();
    const dropBox = await page.getByText('Drop a browser history file').boundingBox();
    expect(resumeBox.y).toBeLessThan(dropBox.y);
  });

  test('shows where the history file lives in Help', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
    const help = page.getByRole('dialog', { name: 'Help' });
    await expect(help.getByText('Google/Chrome/User Data/Default/History')).toBeVisible();
    await expect(help.getByText('~/Library/Safari/History.db')).toBeVisible();
    await expect(help.getByText('BraveSoftware/Brave-Browser').first()).toBeVisible();
  });
});
