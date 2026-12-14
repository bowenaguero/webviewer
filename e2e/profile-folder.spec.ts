import { test, expect, type Page } from '@playwright/test';
import { zipSync } from 'fflate';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs';
import os from 'os';
import path from 'path';
import { clearIndexedDB, fixtures, makeUserDataFolder, waitForTableLoad } from './helpers/fixtures';

// Headless Chromium has showDirectoryPicker. Hiding it makes the page use the
// folder input that Firefox and Safari use, which Playwright can fill.
async function chooseFolder(page: Page, folder: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose folder' }).first().click();
  await (await chooser).setFiles(folder);
}

test.describe('whole-profile folders', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker;
    });
    await page.goto('/');
    await clearIndexedDB(page);
  });

  test('opens a profile folder, reads only artifact files, and shows a profile summary', async ({ page }) => {
    const { profile } = makeUserDataFolder();
    await chooseFolder(page, profile);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });

    await page.getByText('7 files read').click();
    const files = page.locator('main').getByRole('list', { name: 'Files' });
    for (const name of ['History', 'Bookmarks', 'Preferences', 'Secure Preferences', 'Login Data', 'Web Data', 'Network/Cookies']) {
      await expect(files).toContainText(name);
    }
    await expect(files).not.toContainText('Cache');
    await expect(files.getByRole('listitem')).toHaveCount(7);

    const card = page.locator('main').getByRole('list', { name: 'Record types' });
    await expect(card).toContainText('4 bookmarks');
    await expect(card).toContainText('settings');
    await expect(card).toContainText('3 extensions');

    const facts = page.locator('main').getByLabel('Profile', { exact: true });
    await expect(facts).toContainText('131.0.6778.86');
    await expect(facts).toContainText('Analyst workstation');
    await expect(facts).toContainText('Example Search');
  });

  test('keeps profiles apart and lets the user choose one', async ({ page }) => {
    const { root } = makeUserDataFolder({ second: true });
    await chooseFolder(page, root);
    const chooser = page.getByRole('region', { name: '2 profiles found' });
    await expect(chooser).toBeVisible({ timeout: 30000 });
    await expect(chooser).toContainText('Default');
    await expect(chooser).toContainText('Profile 1');
    await chooser.getByRole('button', { name: /Profile 1/ }).click();
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });
    await expect(page.locator('main').getByRole('list', { name: 'Files' })).toContainText('History');
    await expect(page.locator('main').getByRole('list', { name: 'Files' }).getByRole('listitem')).toHaveCount(1);
  });

  test('opens a zip of a profile folder', async ({ page }) => {
    const archive = zipSync({
      'Default/History': readFileSync(fixtures.chromeHistory),
      'Default/Bookmarks': readFileSync(fixtures.chromeBookmarks),
      'Default/Cache/Cache_Data/f_000001': Buffer.from('cache'),
      '__MACOSX/Default/._History': Buffer.from('junk'),
    });
    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'profile.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(archive),
    });
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });
    const files = page.locator('main').getByRole('list', { name: 'Files' });
    await expect(files.getByRole('listitem')).toHaveCount(2);
    await expect(files).toContainText('Bookmarks');
  });

  test('says so when a folder has no browser files', async ({ page }) => {
    const folder = path.join(mkdtempSync(path.join(os.tmpdir(), 'backtrack-empty-')), 'Documents');
    mkdirSync(folder);
    writeFileSync(path.join(folder, 'notes.txt'), 'hi');
    await chooseFolder(page, folder);
    await expect(page.getByText('No browser profile found')).toBeVisible();
  });

  test('skips a file it cannot read and keeps the rest', async ({ page }) => {
    await page.locator('input[type="file"]').first().setInputFiles([
      { name: 'History', mimeType: 'application/octet-stream', buffer: readFileSync(fixtures.chromeHistory) },
      { name: 'Cookies', mimeType: 'application/octet-stream', buffer: Buffer.from('this is not a database') },
    ]);
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });
    await expect(page.locator('main').getByRole('list', { name: 'Files' })).toContainText('Not readable');
  });

  for (const [type, count] of [['Setting', 5], ['Bookmark', 4], ['Extension', 3]] as const) {
    test(`filters the merged timeline to ${type} rows`, async ({ page }) => {
      const { profile } = makeUserDataFolder();
      await chooseFolder(page, profile);
      await page.getByRole('link', { name: 'View history', exact: true }).click({ timeout: 60000 });
      await page.waitForURL(/\/viewer/);
      await waitForTableLoad(page);
      await page.getByRole('searchbox').or(page.getByRole('textbox', { name: /search/i })).first().fill(`type:${type}`);
      const rows = page.locator('table tbody tr[data-history-row]');
      await expect(rows).toHaveCount(count);
      await expect(rows.first()).toContainText(type);
    });
  }

  test('loads the sample profile from the Load a sample menu', async ({ page }) => {
    await page.getByRole('button', { name: 'Load a sample' }).click();
    await page.getByRole('menuitem', { name: /Chrome profile/ }).click();
    await page.getByRole('link', { name: 'View history', exact: true }).waitFor({ timeout: 60000 });
    await expect(page.getByRole('img', { name: 'Chrome' })).toBeVisible();
    const facts = page.locator('main').getByLabel('Profile', { exact: true });
    await expect(facts).toContainText('Analyst workstation');
    await expect(page.locator('main').getByRole('list', { name: 'Record types' })).toContainText('4 bookmarks');
    await page.getByText('7 files read').click();
    await expect(page.locator('main').getByRole('list', { name: 'Files' }).getByRole('listitem')).toHaveCount(7);
  });
});
