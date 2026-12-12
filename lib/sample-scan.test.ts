import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { assertCleanSampleText, findSensitiveText } from './sample-scan';
import { collectHistoryRows } from './browser-parser/collect';
import { sqlJsFromFile } from './browser-parser/test-support';
import type { HistoryRow } from './types';

const samplesDir = path.resolve(process.cwd(), 'samples');
const artifactsDir = path.join(samplesDir, 'artifacts');

function textFromDatabase(filePath: string) {
  const db = new Database(filePath, { readonly: true, fileMustExist: true });
  const tables = (db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    )
    .all()) as { name: string }[];
  const chunks: string[] = [];
  for (const { name } of tables) {
    if (!/^[A-Za-z0-9_]+$/.test(name)) continue;
    const rows = db.prepare(`SELECT * FROM ${name}`).all() as Record<string, unknown>[];
    for (const row of rows) {
      for (const value of Object.values(row)) {
        if (typeof value === 'string' || typeof value === 'bigint') {
          chunks.push(String(value));
        }
      }
    }
  }
  db.close();
  return chunks.join('\n');
}

describe('synthetic history samples', () => {
  const files = readdirSync(samplesDir).filter((name) =>
    /\.(db|sqlite)$/.test(name),
  );

  it('commits a sample for every parser format', () => {
    expect(files.sort()).toEqual([
      'chrome-history.db',
      'edge-history.db',
      'firefox-places.sqlite',
      'safari-history.db',
    ]);
    for (const name of files) {
      expect(statSync(path.join(samplesDir, name)).size).toBeLessThan(200 * 1024);
    }
  });

  it('contains no emails, addresses, or secrets', () => {
    const script = readFileSync(
      path.resolve(process.cwd(), 'scripts/generate-samples.mjs'),
      'utf8',
    );
    assertCleanSampleText(script);
    for (const name of files) {
      assertCleanSampleText(textFromDatabase(path.join(samplesDir, name)));
    }
    for (const name of readdirSync(artifactsDir)) {
      const filePath = path.join(artifactsDir, name);
      assertCleanSampleText(name.endsWith('.json') ? readFileSync(filePath, 'utf8') : textFromDatabase(filePath));
    }
  });

  it('flags the patterns the scan is meant to catch', () => {
    expect(findSensitiveText('person@example.com')).toEqual([
      expect.objectContaining({ name: 'email' }),
    ]);
    expect(findSensitiveText('203.0.113.10')).toEqual([
      expect.objectContaining({ name: 'ipv4' }),
    ]);
    expect(findSensitiveText('token=abc123')).toEqual([
      expect.objectContaining({ name: 'secret-assignment' }),
    ]);
  });

  it('parses each sample into the events that browser records', () => {
    const expectations = {
      'chrome-history.db': { browser: 'Chrome', types: ['Visit', 'Download', 'Keyword'] },
      'edge-history.db': { browser: 'Edge', types: ['Visit', 'Download', 'Keyword'] },
      'firefox-places.sqlite': {
        browser: 'Firefox',
        types: ['Visit', 'Download', 'Bookmark', 'Autofill'],
      },
      'safari-history.db': { browser: 'Safari', types: ['Visit'] },
    };

    for (const [name, expected] of Object.entries(expectations)) {
      const sql = sqlJsFromFile(path.join(samplesDir, name));
      const rows: HistoryRow[] = [];
      try {
        collectHistoryRows(sql, (row) => rows.push(row));
      } finally {
        sql.close();
      }
      const types = new Set(rows.map((row) => row.eventType));
      expect(rows.length, name).toBeGreaterThan(15);
      expect(new Set(rows.map((row) => row.browser)), name).toEqual(
        new Set([expected.browser]),
      );
      for (const type of expected.types) {
        expect(types, name).toContain(type);
      }
    }
  });
});
