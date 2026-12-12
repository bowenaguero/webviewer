import { describe, expect, it } from 'vitest';
import { appendClause, itemMatchesQuery, mergeQuery, parseQuery, removeClause } from './query';
import type { HistoryRow } from './types';

const row: Partial<HistoryRow> = {
  url: 'https://files.example.com/invoice-attachment.zip',
  title: 'Invoice portal',
  eventType: 'Download',
  domain: 'files.example.com',
  apexDomain: 'example.com',
  referrer: 'https://example.com/invoice-portal',
  fileName: 'invoice-attachment.zip',
};

describe('parseQuery', () => {
  it('splits field clauses, quoted phrases, and negation from free text', () => {
    expect(parseQuery('invoice host:files.example.com -type:Visit title:"Invoice portal"')).toEqual({
      text: 'invoice',
      clauses: [
        { negate: false, field: 'host', value: 'files.example.com' },
        { negate: true, field: 'type', value: 'Visit' },
        { negate: false, field: 'title', value: 'Invoice portal' },
      ],
    });
  });
});

describe('itemMatchesQuery', () => {
  it('requires every clause and keeps unmatched extensions out', () => {
    expect(itemMatchesQuery(row, 'ext:zip host:files.example.com')).toBe(true);
    expect(itemMatchesQuery(row, 'ext:pdf')).toBe(false);
    expect(itemMatchesQuery(row, '-type:Download')).toBe(false);
    expect(itemMatchesQuery(row, 'referrer:invoice-portal')).toBe(true);
    expect(itemMatchesQuery(row, 'apex:example.com title:"Invoice portal"')).toBe(true);
    expect(itemMatchesQuery(row, 'host:files')).toBe(true);
    expect(itemMatchesQuery(row, 'host:example.com')).toBe(false);
  });
});

describe('mergeQuery', () => {
  it('keeps existing chips and lifts a newly typed clause out of the text', () => {
    expect(mergeQuery('phishing host:github.com', 'portal ext:zip')).toBe(
      'portal host:github.com ext:zip',
    );
  });
});

describe('clause editing', () => {
  it('appends a field once and can remove it', () => {
    const next = appendClause('invoice', 'host', 'files.example.com');
    expect(next).toBe('invoice host:files.example.com');
    expect(appendClause(next, 'host', 'files.example.com')).toBe(next);
    expect(removeClause(next, 0)).toBe('invoice');
  });
});
