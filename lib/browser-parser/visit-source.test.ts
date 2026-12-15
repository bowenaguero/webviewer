import { describe, it, expect, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { collectHistoryRows } from './collect';
import { sqlJsFromFile } from './test-support';
import type { TransformedRow } from './processing';
import { visitFields, visitSourceTag } from '../artifacts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const WEBKIT_2024 = 13350000000000000;

function chromiumFile(withSource: boolean) {
  const dir = mkdtempSync(path.join(tmpdir(), 'visit-source-'));
  dirs.push(dir);
  const file = path.join(dir, 'History');
  const db = new Database(file);
  db.exec(`
    CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, typed_count INTEGER, last_visit_time INTEGER, hidden INTEGER DEFAULT 0);
    CREATE TABLE visits (id INTEGER PRIMARY KEY, url INTEGER, visit_time INTEGER, from_visit INTEGER, transition INTEGER, external_referrer_url TEXT${withSource ? ', visit_duration INTEGER' : ''});
    INSERT INTO urls VALUES (1, 'https://example.com/', 'Example', 12, 3, ${WEBKIT_2024}, 0);
    INSERT INTO visits (id, url, visit_time, from_visit, transition) VALUES (1, 1, ${WEBKIT_2024}, 0, 1), (2, 1, ${WEBKIT_2024 + 1000000}, 0, 0), (3, 1, ${WEBKIT_2024 + 2000000}, 0, 0);
  `);
  if (withSource) {
    db.exec(`
      UPDATE visits SET visit_duration = 65000000 WHERE id = 1;
      CREATE TABLE visit_source (id INTEGER PRIMARY KEY, source INTEGER NOT NULL);
      INSERT INTO visit_source VALUES (2, 0), (3, 2);
    `);
  }
  db.close();
  return file;
}

function rows(file: string) {
  const sql = sqlJsFromFile(file);
  const out: TransformedRow[] = [];
  try {
    collectHistoryRows(sql, (row) => out.push(row));
  } finally {
    sql.close();
  }
  return out.sort((a, b) => a.visitTime - b.visitTime);
}

describe('Chromium visit source', () => {
  it('labels a visit with no visit_source row as this device, and reads the other sources', () => {
    const [local, synced, extension] = rows(chromiumFile(true));
    expect(local.additionalFields.visitSource).toBe('This device');
    expect(synced.additionalFields.visitSource).toBe('Synced');
    expect(extension.additionalFields.visitSource).toBe('Extension');
  });

  it('reads the visit and typed counts and the time on the page', () => {
    const [first] = rows(chromiumFile(true));
    expect(first.additionalFields.visitCount).toBe(12);
    expect(first.additionalFields.typedCount).toBe(3);
    expect(visitFields(first)).toEqual([
      { label: 'Page visits', value: '12 visits, 3 typed', tier: 'more' },
      { label: 'Time on page', value: '1m 5s', tier: 'more' },
    ]);
  });

  it('still reads visits from a file with no visit_source table or visit_duration column', () => {
    const found = rows(chromiumFile(false));
    expect(found).toHaveLength(3);
    expect(found[0].additionalFields.visitSource).toBeUndefined();
    expect(found[0].additionalFields.typedCount).toBe(3);
    expect(visitFields(found[0]).map((field) => field.label)).toEqual(['Page visits']);
  });
});

describe('visitSourceTag', () => {
  const tag = (visitSource?: string) => visitSourceTag({ additionalFields: { visitSource } });

  it('gives no tag for this device or a file with no source', () => {
    expect(tag('This device')).toBeNull();
    expect(tag(undefined)).toBeNull();
    expect(visitSourceTag({})).toBeNull();
  });

  it('tags synced, extension, and imported visits', () => {
    expect(tag('Synced')).toMatchObject({ label: 'Synced', title: 'Visit source: Synced' });
    expect(tag('Synced')!.detail).toContain('another device');
    expect(tag('Extension')!.label).toBe('Extension');
    expect(tag('Imported from Firefox')).toMatchObject({ label: 'Imported', title: 'Visit source: Imported from Firefox' });
    expect(tag('Imported from Firefox')!.detail).toContain('imported from Firefox');
  });
});

describe('visitFields', () => {
  it('says nothing for a row with no counts', () => {
    expect(visitFields({ additionalFields: { visitCount: 0, typedCount: 0, visitDuration: 0 } })).toEqual([]);
    expect(visitFields({})).toEqual([]);
  });

  it('leaves the typed count out when nothing was typed', () => {
    expect(visitFields({ additionalFields: { visitCount: 1, typedCount: 0 } })[0].value).toBe('1 visit');
  });
});

describe('Chrome sample file', () => {
  it('has one synced visit, one imported visit, and the rest on this device', () => {
    const found = rows(path.resolve(process.cwd(), 'samples/chrome-history.db')).filter((row) => row.eventType !== 'Download');
    const synced = found.filter((row) => row.additionalFields.visitSource === 'Synced');
    expect(synced.map((row) => row.url)).toEqual(['https://apnews.com/']);
    expect(found.filter((row) => row.additionalFields.visitSource === 'Imported from Firefox')).toHaveLength(1);
    expect(found.some((row) => row.additionalFields.visitSource === 'This device')).toBe(true);
  });
});

describe('Safari redirect chains', () => {
  it('links a redirected visit to the visit it came from', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'safari-'));
    dirs.push(dir);
    const file = path.join(dir, 'History.db');
    const db = new Database(file);
    db.exec(`
      CREATE TABLE history_items (id INTEGER PRIMARY KEY, url TEXT, domain_expansion TEXT, visit_count INTEGER);
      CREATE TABLE history_visits (id INTEGER PRIMARY KEY, history_item INTEGER, visit_time REAL, title TEXT, load_successful BOOLEAN, http_non_get BOOLEAN, synthesized BOOLEAN, redirect_source INTEGER, redirect_destination INTEGER, origin INTEGER, generation INTEGER, attributes INTEGER, score INTEGER);
      INSERT INTO history_items VALUES (1, 'https://example.com/portal', NULL, 1), (2, 'https://example.com/go', NULL, 1);
      INSERT INTO history_visits (id, history_item, visit_time, title, redirect_source, redirect_destination, origin) VALUES
        (10, 1, 700000000, 'Portal', NULL, 11, 0),
        (11, 2, 700000001, 'Go', 10, NULL, 1);
    `);
    db.close();
    const [portal, redirect] = rows(file);
    expect(portal.fromVisit).toBeUndefined();
    expect(portal.referrer).toBeUndefined();
    expect(redirect.visitId).toBe(11);
    expect(redirect.fromVisit).toBe(10);
    expect(redirect.transition).toBe('Redirect');
    expect(portal.visitId).toBe(10);
  });
});
