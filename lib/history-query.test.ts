import { describe, expect, it } from 'vitest';
import { createMatcher } from './ioc';
import { rowMatches } from './history-query';
import type { HistoryRow } from './types';

const row: HistoryRow = {
  url: 'https://host42.example.com/p/42',
  title: 'Page 42',
  eventType: 'Visit',
  domain: 'host42.example.com',
  apexDomain: 'example.com',
  visitTime: 100,
  domain_count: 1,
};

describe('row matching', () => {
  it('matches field tags, regex text, and a seen-at-most limit', () => {
    const other: HistoryRow = {
      ...row,
      url: 'https://often.example.com',
      domain: 'often.example.com',
      domain_count: 40,
      visitTime: 50,
    };
    expect(rowMatches(row, { q: 'host:host42.example.com', types: [] })).toBe(true);
    expect(rowMatches(other, { q: 'host:host42.example.com', types: [] })).toBe(false);
    expect(rowMatches(row, { q: 'type:Visit' })).toBe(true);
    expect(rowMatches(row, { q: 'title:Page' })).toBe(true);
    expect(rowMatches(row, { q: 'url:host42' })).toBe(true);
    expect(rowMatches(row, { q: 'host42\\.example' })).toBe(true);
    expect(rowMatches(row, { q: '[invalid' })).toBe(false);
    expect(rowMatches({
      url: 'https://example.com',
      title: 'see [invalid here',
      eventType: 'Visit',
      domain: 'example.com',
      visitTime: 1,
    }, { q: '[invalid' })).toBe(true);
    expect(rowMatches(row, { seen: 1 })).toBe(true);
    expect(rowMatches(other, { seen: 1 })).toBe(false);
    expect(rowMatches(other, { seen: 40 })).toBe(true);
  });
});

describe('IOC criteria', () => {
  const iocMatcher = createMatcher({ domains: ['example.com'], ips: [], urls: [], hashes: [] });
  const stranger = { ...row, url: 'https://elsewhere.test/', domain: 'elsewhere.test' };

  it('keeps only rows that match the list, together with other filters', () => {
    expect(rowMatches(row, { iocMatcher })).toBe(true);
    expect(rowMatches(stranger, { iocMatcher })).toBe(false);
    expect(rowMatches(row, { iocMatcher, types: ['Download'] })).toBe(false);
    expect(rowMatches(stranger, {})).toBe(true);
  });
});
