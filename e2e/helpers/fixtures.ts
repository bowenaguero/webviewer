import type { Page } from '@playwright/test';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';

// Use relative path from the test file location
const samplesDir = path.resolve(process.cwd(), 'samples');

export const fixtures = {
  chromeHistory: path.join(samplesDir, 'chrome-history.db'),
  edgeHistory: path.join(samplesDir, 'edge-history.db'),
  firefoxPlaces: path.join(samplesDir, 'firefox-places.sqlite'),
  safariHistory: path.join(samplesDir, 'safari-history.db'),
  chromeLogins: path.join(samplesDir, 'artifacts', 'chrome-login-data'),
  chromeCookies: path.join(samplesDir, 'artifacts', 'chrome-cookies'),
  chromeFormHistory: path.join(samplesDir, 'artifacts', 'chrome-web-data'),
  chromeExtensions: path.join(samplesDir, 'artifacts', 'chrome-secure-preferences.json'),
  firefoxExtensions: path.join(samplesDir, 'artifacts', 'firefox-extensions.json'),
  chromeBookmarks: path.join(samplesDir, 'artifacts', 'chrome-bookmarks.json'),
  chromePreferences: path.join(samplesDir, 'artifacts', 'chrome-preferences.json'),
};

const PROFILE_FILES: [string, string][] = [
  ['History', fixtures.chromeHistory],
  ['Bookmarks', fixtures.chromeBookmarks],
  ['Preferences', fixtures.chromePreferences],
  ['Secure Preferences', fixtures.chromeExtensions],
  ['Login Data', fixtures.chromeLogins],
  ['Web Data', fixtures.chromeFormHistory],
  ['Network/Cookies', fixtures.chromeCookies],
];

/**
 * Builds a Chrome "User Data" folder from the samples: a full Default profile,
 * a History-only second profile, and a cache folder that must never be opened.
 */
export function makeUserDataFolder(options: { second?: boolean } = {}) {
  const root = path.join(mkdtempSync(path.join(os.tmpdir(), 'backtrack-profile-')), 'User Data');
  const profile = path.join(root, 'Default');
  for (const [name, source] of PROFILE_FILES) {
    mkdirSync(path.dirname(path.join(profile, name)), { recursive: true });
    copyFileSync(source, path.join(profile, name));
  }
  mkdirSync(path.join(profile, 'Cache', 'Cache_Data'), { recursive: true });
  writeFileSync(path.join(profile, 'Cache', 'Cache_Data', 'f_000001'), 'not a browser file');
  writeFileSync(path.join(root, 'Last Version'), '131.0.6778.86');
  if (options.second) {
    mkdirSync(path.join(root, 'Profile 1'), { recursive: true });
    copyFileSync(fixtures.edgeHistory, path.join(root, 'Profile 1', 'History'));
  }
  return { root, profile };
}

/**
 * Helper to wait for navigation after file upload
 */
export async function waitForProcessingComplete(page: Page) {
  // Wait for progress bar to appear (processing started)
  try {
    await page.locator('[role="progressbar"], [class*="progress"]').waitFor({ state: 'visible', timeout: 5000 });
  } catch {
    // Processing might be too fast to see
  }

  const view = page.getByRole('link', { name: 'View history', exact: true });
  await view.waitFor({ timeout: 60000 });
  await view.click();
  await page.waitForURL(/\/viewer/, { timeout: 15000 });
}

/**
 * Helper to clear IndexedDB before tests
 */
export async function clearIndexedDB(page: Page) {
  await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    for (const db of databases) {
      if (db.name) {
        indexedDB.deleteDatabase(db.name);
      }
    }
  });
}

/**
 * Helper to get the current number of visible table rows (excluding header)
 * Since the UI doesn't show "of X" counts, we count actual rows
 */
export async function getVisibleRowCount(page: Page) {
  try {
    // Wait for table to be present
    await page.locator('table tbody tr, [role="row"]').first().waitFor({ timeout: 5000 });

    // Count table rows (excluding header row in thead)
    const rows = page.locator('table tbody tr');
    return await rows.count();
  } catch {
    // Try card view for mobile
    const cards = page.locator('[class*="card"], [data-testid*="history-card"]');
    const cardCount = await cards.count();
    if (cardCount > 0) return cardCount;

    return 0;
  }
}

/**
 * Helper to check if we have any history data loaded
 */
export async function hasHistoryData(page: Page) {
  const rowCount = await getVisibleRowCount(page);
  return rowCount > 0;
}

/**
 * Wait for table data to load
 */
export async function waitForTableLoad(page: Page) {
  // Wait for loading spinner to disappear
  try {
    const spinner = page.locator('[class*="animate-spin"], [class*="loader"]');
    await spinner.waitFor({ state: 'hidden', timeout: 10000 });
  } catch {
    // No spinner or already hidden
  }

  // Wait for at least one row to appear
  await page.locator('table tbody tr').first().waitFor({ timeout: 10000 }).catch(() => {});
}

const CHROME_EPOCH_BASE = 13400000000000000n;

/**
 * Copy the Chrome sample and pad it with synthetic rows so saving takes long
 * enough to observe.
 */
export function buildLargeChromeHistory(rows: number) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'backtrack-large-'));
  const file = path.join(dir, 'large-history.db');
  copyFileSync(fixtures.chromeHistory, file);

  const database = new Database(file);
  const insertUrl = database.prepare(
    'INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?, ?, 1, 0, ?, 0)',
  );
  const insertVisit = database.prepare(
    'INSERT INTO visits (url, visit_time, from_visit, transition, segment_id, visit_duration) VALUES (?, ?, 0, 0, 0, 0)',
  );
  database.transaction(() => {
    for (let index = 0; index < rows; index += 1) {
      const time = Number(CHROME_EPOCH_BASE + BigInt(index) * 1000000n);
      const { lastInsertRowid } = insertUrl.run(`https://example${index % 500}.com/page/${index}`, `Page ${index}`, time);
      insertVisit.run(lastInsertRowid, time);
    }
  })();
  database.close();
  return file;
}

/**
 * Hold a write transaction on the history store so the next write waits
 * behind it for the given time.
 */
export function holdHistoryWrites(page: Page, milliseconds: number) {
  return page.evaluate(
    (duration) =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open('browserHistory');
        request.onsuccess = () => {
          const connection = request.result;
          const transaction = connection.transaction('history', 'readwrite');
          const store = transaction.objectStore('history');
          const end = performance.now() + duration;
          const spin = () => {
            if (performance.now() < end) store.get(0).onsuccess = spin;
          };
          spin();
          transaction.oncomplete = () => connection.close();
          resolve();
        };
      }),
    milliseconds,
  );
}
