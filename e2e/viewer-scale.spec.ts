import { test, expect, type Page } from '@playwright/test';

const ROW_COUNT = 100_000;

async function seedHistory(page: Page, count: number) {
  await page.evaluate(async (total) => {
    const open = () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('browserHistory');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });

    const writeChunk = (db: IDBDatabase, start: number, end: number) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction('history', 'readwrite');
        const store = tx.objectStore('history');
        const base = Date.UTC(2024, 0, 1);
        for (let i = start; i < end; i += 1) {
          store.put({
            url: `https://host${i % 1000}.example.com/p/${i}`,
            domain: `host${i % 1000}.example.com`,
            apexDomain: 'example.com',
            title: `Page ${i}`,
            visitTime: base + i * 1000,
            eventType: i % 50 === 0 ? 'Download' : 'Visit',
            browser: 'Chrome',
            fileName: i % 50 === 0 ? `file-${i}.zip` : '',
            domain_count: (i % 1000) + 1,
            domain_first_visit: base,
            domain_last_visit: base + i * 1000,
            referrer: i % 50 === 0 ? 'https://example.com/invoice-portal' : '',
          });
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

    const db = (await open()) as IDBDatabase;
    const chunk = 5000;
    for (let start = 0; start < total; start += chunk) {
      await writeChunk(db, start, Math.min(total, start + chunk));
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('summary', 'readwrite');
      tx.objectStore('summary').put({
        id: 'current',
        total,
        browser: 'Chrome',
        earliest: Date.UTC(2024, 0, 1),
        latest: Date.UTC(2024, 0, 1) + (total - 1) * 1000,
        eventTypes: [
          { type: 'Visit', count: total - Math.floor(total / 50) },
          { type: 'Download', count: Math.floor(total / 50) },
        ],
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, count);
}

test.describe('Viewer scale', () => {
  test('builds the index for a 100k store once, then opens it quickly', async ({ page }) => {
    test.setTimeout(180000);
    await page.goto('/');
    await page.evaluate(async () => {
      const databases = await indexedDB.databases();
      await Promise.all(
        databases.map(
          (entry) =>
            new Promise<void>((resolve) => {
              if (!entry.name) {
                resolve();
                return;
              }
              const request = indexedDB.deleteDatabase(entry.name);
              request.onsuccess = () => resolve();
              request.onerror = () => resolve();
            }),
        ),
      );
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Getting started' })).toBeVisible();
    await page.waitForFunction(async () => {
      const databases = await indexedDB.databases();
      return databases.some((entry) => entry.name === 'browserHistory' && entry.version! >= 5);
    });
    await seedHistory(page, ROW_COUNT);

    const started = Date.now();
    await page.goto('/viewer');
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    const elapsed = Date.now() - started;
    const queryMs = Number(await page.locator('[data-query-ms]').getAttribute('data-query-ms'));
    expect(queryMs).toBeLessThan(10000);
    expect(elapsed).toBeLessThan(15000);
    await expect(page.getByRole('status')).toContainText('100,000 results');

    await page.reload();
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    const reopenedMs = Number(await page.locator('[data-query-ms]').getAttribute('data-query-ms'));
    expect(reopenedMs).toBeLessThan(1500);

    const search = page.getByRole('textbox', { name: 'Search history' });
    await search.fill('host42.example.com/p/42');
    await expect(page.getByText('Page 42').first()).toBeVisible({ timeout: 10000 });
  });
});
