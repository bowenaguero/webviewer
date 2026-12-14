import { describe, it, expect } from 'vitest';
import { transformRow } from './processing';

const parse = (columns: string[], valueRow: unknown[]) => transformRow(valueRow, columns);

describe('transformRow', () => {
  it('keeps a lowercase file hash and drops an empty one', () => {
    const columns = ['url', 'lastVisitTime', 'eventType', 'fileHash'];
    expect(parse(columns, ['https://example.com/a.zip', 1000000000000, 'Download', 'ABCDEF']).fileHash).toBe('abcdef');
    expect(parse(columns, ['https://example.com/a.zip', 1000000000000, 'Download', '']).fileHash).toBeUndefined();
  });

  it('records which epoch the raw time was stored in', () => {
    const columns = ['url', 'lastVisitTime', 'eventType'];
    const format = (time: unknown) => parse(columns, ['https://example.com', time, 'Visit']).timeFormat;
    expect(format(13350000000000000)).toBe(1);
    expect(format(1700000000000000)).toBe(2);
    expect(format(720000000)).toBe(3);
    expect(format(1700000000)).toBe(4);
    expect(format(null)).toBeUndefined();
    // Zero and all ones are Chromium's "never set" markers, not dates.
    expect(format(0)).toBe(5);
    expect(format(18446744073709551615)).toBe(5);
  });

  it('turns an unset time into 0 instead of a made-up date', () => {
    const columns = ['url', 'lastVisitTime', 'eventType'];
    expect(parse(columns, ['https://example.com', 0, 'Visit']).visitTime).toBe(0);
    expect(parse(columns, ['https://example.com', 18446744073709551615, 'Visit']).visitTime).toBe(0);
  });

  describe('URL and domain processing', () => {
    it('extracts domain from valid URL', () => {
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType'],
        ['https://example.com/page', 1000000000000, 'Example', 'Visit'],
      );
      expect(row.url).toBe('https://example.com/page');
      expect(row.domain).toBe('example.com');
    });

    it('extracts domain from URL with subdomain', () => {
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType'],
        ['https://sub.example.com/page', 1000000000000, 'Example', 'Visit'],
      );
      expect(row.domain).toBe('sub.example.com');
    });

    it('returns Unknown for an invalid or empty URL', () => {
      expect(
        parse(
          ['url', 'lastVisitTime', 'title', 'eventType'],
          ['not-a-valid-url', 1000000000000, 'Example', 'Visit'],
        ).domain,
      ).toBe('Unknown');
      expect(
        parse(
          ['url', 'lastVisitTime', 'title', 'eventType'],
          ['', 1000000000000, 'Example', 'Visit'],
        ).domain,
      ).toBe('Unknown');
    });
  });

  describe('timestamp processing', () => {
    it('converts a Chrome/Edge FILETIME timestamp', () => {
      const chromeTimestamp = 13350000000000000;
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType'],
        ['https://example.com', chromeTimestamp, 'Example', 'Visit'],
      );
      expect(row.visitTime).toBeLessThan(chromeTimestamp);
      expect(typeof row.visitTime).toBe('number');
    });

    it('converts a Firefox microsecond timestamp', () => {
      const firefoxTimestamp = 1700000000000000;
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType'],
        ['https://example.com', firefoxTimestamp, 'Example', 'Visit'],
      );
      expect(row.visitTime).toBe(firefoxTimestamp / 1000);
    });

    it('converts a Safari Mac absolute timestamp', () => {
      const safariTimestamp = 700000000;
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType'],
        ['https://example.com', safariTimestamp, 'Example', 'Visit'],
      );
      expect(row.visitTime).toBe((safariTimestamp + 978307200) * 1000);
    });

    it('returns non-numeric and unmatched timestamps as-is', () => {
      expect(
        parse(
          ['url', 'lastVisitTime', 'title', 'eventType'],
          ['https://example.com', 'invalid', 'Example', 'Visit'],
        ).visitTime,
      ).toBe('invalid');
      expect(
        parse(
          ['url', 'lastVisitTime', 'title', 'eventType'],
          ['https://example.com', 5000000000, 'Example', 'Visit'],
        ).visitTime,
      ).toBe(5000000000);
    });
  });

  describe('column mapping', () => {
    it('maps standard columns and skips an empty referrer', () => {
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType', 'eventEntity', 'browser', 'eventEntityType', 'referrer'],
        ['https://example.com', 1700000000000, 'Example Title', 'Download', 'file.pdf', 'Chrome', 'File Name', ''],
      );
      expect(row.title).toBe('file.pdf');
      expect(row.fileName).toBe('file.pdf');
      expect(row.filePath).toBe('file.pdf');
      expect(row.eventType).toBe('Download');
      expect(row.eventEntity).toBe('file.pdf');
      expect(row.browser).toBe('Chrome');
      expect(row.eventEntityType).toBe('File Name');
      expect(row.referrer).toBeUndefined();
    });

    it('keeps a referrer and unmapped columns on the row', () => {
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType', 'referrer', 'customField'],
        ['https://example.com', 1700000000000, 'Example', 'Visit', 'https://google.com', 'custom value'],
      );
      expect(row.referrer).toBe('https://google.com');
      expect(row.additionalFields.customField).toBe('custom value');
    });

    it('preserves null title and event entity', () => {
      const row = parse(
        ['url', 'lastVisitTime', 'title', 'eventType', 'eventEntity'],
        ['https://example.com', 1700000000000, null, 'Visit', null],
      );
      expect(row.title).toBeNull();
      expect(row.eventEntity).toBeNull();
    });
  });
});
