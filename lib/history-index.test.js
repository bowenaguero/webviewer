import { describe, expect, it } from 'vitest';
import { createMatcher } from './ioc';
import { createIndexBuilder, indexFromRecords, indexRecords } from './history-index';
import {
  countFlagged,
  entryFlags,
  matchPositions,
  pagePositions,
  pickPositions,
  summarizeIndex,
} from './history-index-query';
import { rowMatches } from './history-query';
import { buildIndexTimeline, buildTimeline } from './timeline';

const HOUR = 3600000;

function makeRows(count) {
  return Array.from({ length: count }, (_, i) => {
    const download = i % 25 === 0;
    const page = i % 40;
    const domain = `host${page % 7}.example${page % 3}.com`;
    return {
      id: i + 1,
      url: `https://${domain}/page/${page}`,
      title: download ? `file-${i}.zip` : `Page ${i % 40} invoice`,
      domain,
      apexDomain: `example${page % 3}.com`,
      eventType: download ? 'Download' : 'Visit',
      browser: 'Chrome',
      fileName: download ? `file-${i}.zip` : undefined,
      referrer: page % 5 === 0 ? 'https://news.test/' : undefined,
      visitTime: ((i * 7919) % count) * HOUR,
      url_count: (i % 40) + 1,
      domain_count: (i % 7) + 1,
      domain_unique_urls: 3,
      apex_domain_count: 10,
      apex_domain_unique_urls: 4,
      apex_domain_unique_subdomains: 2,
    };
  });
}

function buildIndex(rows) {
  const builder = createIndexBuilder();
  for (const row of rows) builder.add(row, row.id);
  return builder.finish('stamp');
}

function expectedIds(rows, criteria) {
  return rows
    .filter((row) => rowMatches({ ...row }, { ...criteria }))
    .map((row) => row.id)
    .sort((a, b) => a - b);
}

function indexedIds(index, criteria) {
  const positions = matchPositions(index, criteria, entryFlags(index, criteria));
  return [...positions].map((position) => index.columns.ids[position]).sort((a, b) => a - b);
}

describe('column index', () => {
  const rows = makeRows(600);
  const index = buildIndex(rows);

  it('sorts rows by time and shares one entry across repeat urls', () => {
    const times = [...index.columns.visitTime];
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(index.meta.count).toBe(600);
    expect(index.entries.length).toBeLessThan(600);
  });

  it.each([
    ['everything', {}],
    ['regex text', { q: 'invoice' }],
    ['text and clause', { q: 'page host:host3' }],
    ['negated clause', { q: '-host:host3' }],
    ['ext clause', { q: 'ext:zip' }],
    ['type', { types: ['Download'] }],
    ['unknown type', { types: ['Bookmark'] }],
    ['seen', { seen: 2 }],
    ['time window', { start: 100 * HOUR, end: 300 * HOUR }],
    ['range', { ranges: { url_count: { min: 5, max: 20 }, domain_count: { min: null, max: 3 } } }],
    ['combined', { q: 'invoice', types: ['Visit'], seen: 4, start: 50 * HOUR, end: 400 * HOUR }],
  ])('returns the same rows as row matching for %s', (_, criteria) => {
    expect(indexedIds(index, criteria)).toEqual(expectedIds(rows, criteria));
  });

  it('applies an IOC matcher once per entry', () => {
    const iocMatcher = createMatcher({ domains: ['example1.com'], ips: [], urls: [], hashes: [] });
    const criteria = { iocMatcher };
    expect(indexedIds(index, criteria)).toEqual(expectedIds(rows, criteria));
    expect(countFlagged(index, entryFlags(index, criteria))).toBe(expectedIds(rows, criteria).length);
  });

  it('pages newest first and oldest first', () => {
    const positions = matchPositions(index, {}, null);
    const newest = pagePositions(positions, { sort: 'desc', page: 1, per: 3 });
    const oldest = pagePositions(positions, { sort: 'asc', page: 1, per: 3 });
    const times = index.columns.visitTime;
    expect(times[newest[0]]).toBeGreaterThanOrEqual(times[newest[1]]);
    expect(times[oldest[0]]).toBeLessThanOrEqual(times[oldest[1]]);
    expect(pagePositions(positions, { sort: 'desc', page: 201, per: 3 })).toEqual([]);
    expect(pickPositions(positions, { sort: 'desc' }, 2)).toEqual(newest.slice(0, 2));
  });

  it('summarizes types, browser, and time bounds', () => {
    const summary = summarizeIndex(index);
    expect(summary.total).toBe(600);
    expect(summary.browser).toBe('Chrome');
    expect(summary.eventTypes[0]).toEqual({ type: 'Visit', count: 576 });
    expect(summary.earliest).toBe(Math.min(...rows.map((row) => row.visitTime)));
    expect(summary.latest).toBe(Math.max(...rows.map((row) => row.visitTime)));
  });

  it('survives a round trip through stored records', () => {
    const restored = indexFromRecords(indexRecords(index));
    expect(restored.meta).toEqual(index.meta);
    expect(indexedIds(restored, { q: 'invoice' })).toEqual(indexedIds(index, { q: 'invoice' }));
    expect(indexFromRecords([])).toBeNull();
  });

  it('counts the same timeline buckets as the row scan', () => {
    const summary = summarizeIndex(index);
    const criteria = { q: 'invoice', types: ['Visit'] };
    const fromRows = buildTimeline(rows.map((row) => ({ ...row })), { ...criteria }, summary);
    const fromIndex = buildIndexTimeline(index, { ...criteria }, summary);
    expect(fromIndex).toEqual(fromRows);
  });
});
