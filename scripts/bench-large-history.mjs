import { chromium } from '@playwright/test';
import { createReadStream, createWriteStream, mkdtempSync, rmSync } from 'fs';
import { pipeline } from 'stream/promises';
import { createGunzip } from 'zlib';
import os from 'os';
import path from 'path';
import { parseArgs } from 'util';

const { values } = parseArgs({
  options: {
    file: { type: 'string' },
    url: { type: 'string', default: 'http://localhost:3000' },
    chromium: { type: 'string', default: process.env.CHROMIUM_PATH || '' },
    'import-timeout': { type: 'string', default: '1800' },
    'query-timeout': { type: 'string', default: '120' },
    profile: { type: 'string', default: '' },
    'skip-import': { type: 'boolean', default: false },
  },
});

if (!values.file) {
  console.error('usage: node scripts/bench-large-history.mjs --file <history.db> [--url http://localhost:3000] [--profile dir] [--skip-import]');
  process.exit(1);
}

async function plainFile(file) {
  if (!file.endsWith('.gz')) return file;
  const out = path.join(mkdtempSync(path.join(os.tmpdir(), 'webviewer-bench-file-')), path.basename(file, '.gz'));
  await pipeline(createReadStream(file), createGunzip(), createWriteStream(out));
  return out;
}

const queryTimeoutMs = Number(values['query-timeout']) * 1000;
const base = { mode: 'page', sort: 'desc', page: 1, per: 15, types: [], ranges: {}, start: null, end: null };

// A persistent profile uses disk-backed storage like a real browser. A default
// headless context is in-memory and runs out of quota near 1 GB.
const profileDir = values.profile || mkdtempSync(path.join(os.tmpdir(), 'webviewer-bench-'));
const context = await chromium.launchPersistentContext(profileDir, {
  headless: true,
  ...(values.chromium ? { executablePath: values.chromium } : {}),
});
const page = await context.newPage();
await page.goto(values.url);

const importStarted = Date.now();
let importMs = null;
if (values['skip-import']) {
  await page.goto(`${values.url}/viewer`);
} else {
  await page.locator('input[type="file"]').setInputFiles(await plainFile(values.file));
  const view = page.getByRole('link', { name: 'View history', exact: true });
  await view.waitFor({ timeout: Number(values['import-timeout']) * 1000 });
  importMs = Date.now() - importStarted;
  await view.click();
  await page.waitForURL(/\/viewer/);
}
await page.locator('table tbody tr').first().waitFor({ timeout: queryTimeoutMs }).catch(() => {});

const storage = await page.evaluate(async () => (await navigator.storage.estimate()).usage);

const runQuery = (criteria, reuse) =>
  page.evaluate(
    ({ criteria, reuse, timeout }) =>
      new Promise((resolve) => {
        if (!reuse || !window.__benchWorker) {
          window.__benchWorker?.terminate();
          window.__benchWorker = new Worker('/historyQuery.worker.js');
        }
        const worker = window.__benchWorker;
        const started = performance.now();
        const finish = (payload) => {
          clearTimeout(timer);
          resolve(payload);
        };
        const timer = setTimeout(() => {
          worker.terminate();
          window.__benchWorker = null;
          finish({ error: 'timeout' });
        }, timeout);
        worker.onmessage = (event) => {
          const { result, error } = event.data;
          const ms = Math.round(performance.now() - started);
          if (error) return finish({ error, ms });
          finish({
            ms,
            total: result.total ?? result.timeline?.total ?? result.count ?? null,
            rows: result.rows?.length ?? null,
          });
        };
        worker.onerror = (event) => finish({ error: event.message || 'worker error' });
        worker.postMessage({ id: 1, criteria });
      }),
    { criteria, reuse, timeout: queryTimeoutMs },
  );

const probe = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const worker = new Worker('/historyQuery.worker.js');
      worker.onmessage = (event) => {
        worker.terminate();
        resolve(event.data.result || null);
      };
      worker.postMessage({
        id: 1,
        criteria: { mode: 'page', sort: 'desc', page: 1, per: 1, types: [], ranges: {} },
      });
    }),
);

const dbTotal = probe?.dbTotal ?? null;
const latest = probe?.summary?.latest ?? Date.now();
const earliest = probe?.summary?.earliest ?? 0;
const host = probe?.rows?.[0]?.domain || 'example.com';

const cases = [
  ['page, newest first', { ...base }],
  ['page 5000', { ...base, page: 5000 }],
  ['search "invoice"', { ...base, q: 'invoice' }],
  ['search regex', { ...base, q: 'docs\\d+\\.(com|org)/login' }],
  [`host: clause`, { ...base, q: `host:${host}` }],
  ['type Download', { ...base, types: ['Download'] }],
  ['seen once', { ...base, seen: 1 }],
  ['last 30 days', { ...base, start: latest - 30 * 86400000, end: latest }],
  ['range url_count 2+', { ...base, ranges: { url_count: { min: 2, max: null } } }],
  ['timeline, all data', { ...base, mode: 'timeline' }],
  ['timeline, search', { ...base, mode: 'timeline', q: 'invoice' }],
  ['timeline, one year', { ...base, mode: 'timeline', start: latest - 365 * 86400000, end: latest }],
];

const results = [];
for (const [name, criteria] of cases) {
  const first = await runQuery(criteria, false);
  const second = first.error ? first : await runQuery(criteria, true);
  results.push({ name, first, second });
}

await context.close();
if (!values.profile) rmSync(profileDir, { recursive: true, force: true });

const cell = (run) => (run.error ? `FAIL (${run.error})` : `${run.ms} ms`);
console.log(`\nfile: ${values.file}`);
console.log(`rows stored: ${dbTotal}`);
console.log(`span: ${new Date(earliest).toISOString().slice(0, 10)} to ${new Date(latest).toISOString().slice(0, 10)}`);
if (importMs != null) console.log(`import (parse + save): ${(importMs / 1000).toFixed(1)} s`);
console.log(`IndexedDB usage: ${(storage / 1048576).toFixed(0)} MB`);
console.log('\n| query | cold worker | warm worker | matches |');
console.log('| --- | --- | --- | --- |');
for (const { name, first, second } of results) {
  console.log(`| ${name} | ${cell(first)} | ${cell(second)} | ${second.total ?? first.total ?? '-'} |`);
}
