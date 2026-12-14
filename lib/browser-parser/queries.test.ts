import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { BROWSER_QUERIES } from './queries';
import { collectHistoryRows } from './collect';
import { prepareFromExec } from './test-support';
import { transformRow } from './processing';
import type { TransformedRow } from './processing';
import type { HistoryRow } from '@/lib/types';

const firefoxFixture = fileURLToPath(
  new URL('../../samples/firefox-places.sqlite', import.meta.url),
);

describe('Firefox download query', () => {
  it('keeps only destination-file annotations', () => {
    expect(BROWSER_QUERIES.firefox.downloads).toContain(
      'downloads/destinationFileURI',
    );
    expect(BROWSER_QUERIES.firefox.downloads).toContain('moz_anno_attributes');

    const db = new Database(firefoxFixture, { readonly: true, fileMustExist: true });
    const rows = db.prepare(BROWSER_QUERIES.firefox.downloads).all() as Record<string, unknown>[];
    db.close();

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.eventType === 'Download')).toBe(true);
    expect(rows.every((row) => String(row.eventEntity).startsWith('file://'))).toBe(
      true,
    );
    expect(rows.some((row) => String(row.eventEntity).includes('not a download'))).toBe(
      false,
    );
  });
});

describe('Chromium download query', () => {
  it('uses the final downloads_url_chains URL and keeps the tab URL as the referrer', () => {
    const chromeFixture = fileURLToPath(
      new URL('../../samples/chrome-history.db', import.meta.url),
    );
    const db = new Database(chromeFixture, { readonly: true, fileMustExist: true });
    const rows = db.prepare(BROWSER_QUERIES.chrome.downloads).all() as Record<string, unknown>[];
    db.close();

    const invoice = rows.find((row) => String(row.filePath).includes('invoice-attachment.zip'))!;
    expect(invoice.url).toBe('https://example.com/files/invoice-attachment.zip');
    expect(invoice.referrer).toBe('https://example.com/invoice-portal');
    expect(invoice.filePath).toContain('invoice-attachment.zip');
    expect(invoice.fileHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('reads the end time as a UTC string, and leaves an unfinished download empty', () => {
    const chromeFixture = fileURLToPath(new URL('../../samples/chrome-history.db', import.meta.url));
    const db = new Database(chromeFixture, { readonly: true, fileMustExist: true });
    const rows = db.prepare(BROWSER_QUERIES.chrome.downloads).all() as Record<string, unknown>[];
    db.close();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.endTime === null || /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(row.endTime))).toBe(true);
    }
  });
});

describe('collectHistoryRows', () => {
  it('labels a Chromium file from its internal URLs and skips failed queries', () => {
    const visitRow = {
      columns: [
        'lastVisitTime',
        'url',
        'title',
        'eventEntity',
        'referrer',
        'eventEntityType',
        'eventType',
        'browser',
      ],
      values: [
        [
          13350000000000000,
          'https://example.com',
          'Example',
          'https://example.com',
          '',
          'URL',
          'Visit',
          'Chromium',
        ],
      ],
    };

    const exec = (query: string) => {
      if (query.includes('FROM urls') && query.includes('lower(url)')) {
        return [{ columns: ['url'], values: [['brave://settings']] }];
      }
      if (query.includes('urls ON visits.url')) {
        return [visitRow];
      }
      throw new Error('skip');
    };
    const sqlDb = { exec, prepare: prepareFromExec(exec) };

    const rows: HistoryRow[] = [];
    collectHistoryRows(sqlDb, (row) => rows.push(row));

    expect(rows).toHaveLength(1);
    expect(rows[0].browser).toBe('Brave');
    expect(rows[0].url).toBe('https://example.com');
  });

  it('returns no rows when every query fails', () => {
    const rows: HistoryRow[] = [];
    const count = collectHistoryRows(
      {
        exec() {
          throw new Error('no such table');
        },
        prepare() {
          throw new Error('no such table');
        },
      },
      (row) => rows.push(row),
    );
    expect(count).toBe(0);
    expect(rows).toEqual([]);
  });
});

describe('Navigation chain columns', () => {
  const open = (name: string) =>
    new Database(fileURLToPath(new URL(`../../samples/${name}`, import.meta.url)), {
      readonly: true,
      fileMustExist: true,
    });

  const collect = (name: string, browserKey: string) => {
    const db = open(name);
    const rows: TransformedRow[] = [];
    for (const query of [BROWSER_QUERIES[browserKey].visits, BROWSER_QUERIES[browserKey].downloads]) {
      const statement = db.prepare(query);
      const columns = statement.columns().map((column) => column.name);
      for (const row of statement.raw().all() as unknown[][]) rows.push(transformRow(row, columns, {}));
    }
    db.close();
    return rows;
  };

  const github = (rows: HistoryRow[]) =>
    rows.filter((row) => row.eventType === 'Visit' && row.url === 'https://github.com/');

  it('links Chromium visits through from_visit and decodes transitions', () => {
    const rows = collect('chrome-history.db', 'chrome');
    const redirect = rows.find((row) => row.url === 'https://example.com/go/invoice');
    const parent = rows.find((row) => row.visitId === redirect!.fromVisit);

    expect(redirect!.transition).toBe('Redirect');
    expect(parent!.visitTime).toBeLessThan(redirect!.visitTime);
    expect(parent!.url).toBe('https://example.com/invoice-portal');
    expect(github(rows).map((row) => row.transition).sort()).toEqual(['Reload', 'Typed']);
    expect(rows.find((row) => row.url === 'https://example.com/')!.fromVisit).toBeUndefined();
  });

  it('links Firefox visits through from_visit and visit_type', () => {
    const rows = collect('firefox-places.sqlite', 'firefox');
    const redirect = rows.find((row) => row.url === 'https://example.com/go/invoice');

    expect(redirect!.transition).toBe('Redirect');
    expect(rows.find((row) => row.visitId === redirect!.fromVisit)!.url).toBe(
      'https://example.com/invoice-portal',
    );
    expect(github(rows).map((row) => row.transition).sort()).toEqual(['Reload', 'Typed']);
  });

  it('gives a Firefox download the visit it came from', () => {
    const rows = collect('firefox-places.sqlite', 'firefox');
    const download = rows.find(
      (row) => row.eventType === 'Download' && row.fileName === 'invoice-attachment.zip',
    );
    const origin = rows.find((row) => row.visitId === download!.fromVisit);

    expect(origin!.url).toBe('https://example.com/invoice-portal');
    expect(download!.visitId).toBeUndefined();
  });
});

describe('Search events', () => {
  it('labels search pages Search and drops the Keyword row for the same visit', async () => {
    const db = new Database(':memory:');
    db.exec(`
      CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, typed_count INTEGER, last_visit_time INTEGER, hidden INTEGER);
      CREATE TABLE visits (id INTEGER PRIMARY KEY, url INTEGER, visit_time INTEGER, from_visit INTEGER, transition INTEGER, segment_id INTEGER, visit_duration INTEGER, external_referrer_url TEXT);
      CREATE TABLE content_annotations (visit_id INTEGER, search_terms TEXT);
      INSERT INTO urls VALUES (1, 'https://www.google.com/search?q=tor+browser', 'tor browser - Google', 1, 0, 13412700000000000, 0),
                              (2, 'https://example.com/', 'Example', 1, 0, 13412700100000000, 0),
                              (3, 'https://intranet.corp/lookup?id=9', 'Find', 1, 0, 13412700200000000, 0);
      INSERT INTO visits VALUES (1, 1, 13412700000000000, 0, 0, 0, 0, ''), (2, 2, 13412700100000000, 0, 0, 0, 0, ''), (3, 3, 13412700200000000, 0, 0, 0, 0, '');
      INSERT INTO content_annotations VALUES (1, 'tor browser'), (3, 'internal lookup');
    `);
    const { historyRows } = await import('./collect');
    const wrapped = {
      prepare(sql: string) {
        const stmt = db.prepare(sql);
        const cols = stmt.columns().map((c) => c.name);
        const iter = stmt.raw().iterate();
        let row: unknown[] | undefined;
        return {
          getColumnNames: () => cols,
          step: () => ((row = iter.next().value as unknown[] | undefined) !== undefined),
          get: () => row,
          free: () => undefined,
        };
      },
    };
    const rows = [...historyRows(wrapped as never)].filter((r) => /google|example|intranet/.test(String(r.url)));
    db.close();
    const kinds = rows.map((r) => `${r.eventType}:${r.url}`).sort();
    expect(kinds).toEqual([
      'Search:https://intranet.corp/lookup?id=9',
      'Search:https://www.google.com/search?q=tor+browser',
      'Visit:https://example.com/',
      'Visit:https://intranet.corp/lookup?id=9',
    ]);
    const kept = rows.find((r) => r.eventType === 'Search' && String(r.url).includes('intranet'))!;
    expect(kept.eventEntity).toBe('internal lookup');
  });
});
