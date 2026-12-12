import { describe, it, expect } from 'vitest';
import { highlightParts, itemMatchesSearch } from './search';
import type { HistoryRow } from './types';

const item: Partial<HistoryRow> = {
  url: 'https://example.com/invoice-portal',
  title: 'Secure invoice portal',
  eventType: 'Visit',
  eventEntity: 'https://example.com/invoice-portal',
  referrer: 'https://news.example.net/story',
  domain: 'example.com',
  apexDomain: 'example.com',
  fileName: 'invoice-attachment.zip',
  filePath: 'C:\\Users\\analyst\\Downloads\\invoice-attachment.zip',
};

describe('itemMatchesSearch', () => {
  it('matches literally, including host, apex, referrer, and file name', () => {
    expect(itemMatchesSearch(item, 'example.com')).toBe(true);
    expect(itemMatchesSearch(item, 'news.example.net')).toBe(true);
    expect(itemMatchesSearch(item, 'invoice-attachment.zip')).toBe(true);
    expect(itemMatchesSearch(item, 'g[io]t')).toBe(false);
  });

  it('uses regex only when asked', () => {
    expect(itemMatchesSearch(item, 'invo.ce', { regex: true })).toBe(true);
    expect(itemMatchesSearch(item, 'invo.ce')).toBe(false);
  });
});

describe('highlightParts', () => {
  it('marks the literal match', () => {
    expect(highlightParts('Secure invoice portal', 'invoice')).toEqual([
      { text: 'Secure ', match: false },
      { text: 'invoice', match: true },
      { text: ' portal', match: false },
    ]);
  });
});
