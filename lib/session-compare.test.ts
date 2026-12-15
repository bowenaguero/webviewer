import { describe, expect, it } from 'vitest';
import {
  addRows,
  compareProfiles,
  createProfile,
  facetCsv,
  matches,
  pageKey,
  verdictFor,
} from './session-compare';
import type { HistoryRow } from './types';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 5, 1);

function visit(url: string, offset = 0, extra: Partial<HistoryRow> = {}): HistoryRow {
  const host = new URL(url).hostname;
  return {
    eventType: 'Visit',
    visitTime: T0 + offset * DAY,
    url,
    domain: host,
    apexDomain: host.split('.').slice(-2).join('.'),
    ...extra,
  };
}

function profile(rows: HistoryRow[]) {
  const result = createProfile();
  addRows(result, rows, T0 + 365 * DAY);
  return result;
}

describe('pageKey', () => {
  it('drops the query, fragment and trailing slash', () => {
    expect(pageKey('https://a.com/x/?utm=1#top')).toBe('https://a.com/x');
    expect(pageKey('https://a.com/')).toBe('https://a.com');
    expect(pageKey('https://a.com/x')).toBe('https://a.com/x');
  });
});

describe('addRows', () => {
  it('counts visits per site and keeps the first and last time', () => {
    const result = profile([
      visit('https://www.example.com/a', 3),
      visit('https://news.example.com/b', 1),
      visit('https://other.org/', 2),
    ]);
    expect(result.rows).toBe(3);
    expect(result.sites.get('example.com')).toEqual({ count: 2, first: T0 + DAY, last: T0 + 3 * DAY });
    expect(result.first).toBe(T0 + DAY);
    expect(result.last).toBe(T0 + 3 * DAY);
  });

  it('ignores non-web addresses and impossible times', () => {
    const result = profile([
      visit('https://ok.com/', 1),
      { eventType: 'Visit', visitTime: T0, url: 'chrome://settings', domain: 'settings', apexDomain: 'settings' },
      visit('https://future.com/', 4000),
      visit('https://zero.com/', 0, { visitTime: 0 }),
    ]);
    expect(result.sites.has('settings')).toBe(false);
    expect(result.last).toBe(T0 + DAY);
    expect(result.sites.get('zero.com')?.first).toBe(0);
  });

  it('collects downloads by hash, extensions by id, and search words', () => {
    const result = profile([
      { eventType: 'Download', visitTime: T0, fileName: 'Setup.exe', fileHash: 'ABC' },
      { eventType: 'Download', visitTime: T0, fileName: 'renamed.exe', fileHash: 'abc' },
      { eventType: 'Extension', visitTime: T0, title: 'Ad Blocker', eventEntity: 'ID1' },
      visit('https://www.google.com/search?q=Invoice+Scam'),
    ]);
    expect(result.downloads.size).toBe(1);
    expect(result.downloads.get('abc')?.count).toBe(2);
    expect(result.extensions.get('id1')?.label).toBe('Ad Blocker');
    expect(result.searches.has('invoice scam')).toBe(true);
  });

  it('stops adding new pages at the limit but keeps counting known ones', () => {
    const result = createProfile();
    addRows(result, [visit('https://a.com/1'), visit('https://a.com/1?x=2')]);
    expect(result.pages.get('https://a.com/1')?.count).toBe(2);
  });
});

describe('compareProfiles', () => {
  const a = profile([
    visit('https://google.com/', 0),
    visit('https://github.com/x', 1),
    visit('https://only-a.com/', 2),
    { eventType: 'Download', visitTime: T0, fileName: 'tool.zip', fileHash: 'h1' },
  ]);
  const b = profile([
    visit('https://google.com/', 10),
    visit('https://github.com/x?tab=1', 11),
    visit('https://only-b.com/', 12),
    { eventType: 'Download', visitTime: T0 + 10 * DAY, fileName: 'tool (1).zip', fileHash: 'h1' },
  ]);

  it('splits sites into shared and only-one-side', () => {
    const { facets } = compareProfiles(a, b);
    expect(facets.sites.shared.map((e) => e.key).sort()).toEqual(['github.com', 'google.com']);
    expect(facets.sites.onlyA.map((e) => e.key)).toEqual(['only-a.com']);
    expect(facets.sites.onlyB.map((e) => e.key)).toEqual(['only-b.com']);
  });

  it('matches pages without their query and downloads by hash', () => {
    const { facets } = compareProfiles(a, b);
    expect(facets.pages.shared.map((e) => e.label)).toContain('github.com/x');
    expect(facets.downloads.shared).toHaveLength(1);
  });

  it('scores likeness and containment', () => {
    const result = compareProfiles(a, b);
    expect(result.likeness).toBeCloseTo(2 / 4);
    expect(result.aInB).toBeCloseTo(2 / 3);
    expect(verdictFor(result.likeness, 2)).toBe('some');
  });

  it('says whether the time ranges overlap or leave a gap', () => {
    expect(compareProfiles(a, b).time).toEqual({ kind: 'gap', span: 8 * DAY });
    const near = profile([visit('https://x.com/', 1.5), visit('https://x.com/', 5)]);
    expect(compareProfiles(a, near).time.kind).toBe('overlap');
  });

  it('handles empty histories', () => {
    const result = compareProfiles(createProfile(), createProfile());
    expect(result.likeness).toBe(0);
    expect(result.time.kind).toBe('unknown');
    expect(verdictFor(result.likeness, 0)).toBe('none');
  });
});

describe('helpers', () => {
  it('filters entries by label or detail', () => {
    const entry = { key: 'k', label: 'a.com/x', detail: 'Hello', a: null, b: null };
    expect(matches(entry, 'hello')).toBe(true);
    expect(matches(entry, 'zzz')).toBe(false);
    expect(matches(entry, '')).toBe(true);
  });

  it('writes csv with quoting', () => {
    const csv = facetCsv([{ key: 'k', label: 'a,b', a: { count: 2, first: T0, last: T0 }, b: null }]);
    expect(csv.split('\n')[1]).toMatch(/^"a,b",,2,2026-06-01/);
  });
});
