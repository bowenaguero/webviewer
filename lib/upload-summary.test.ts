import { describe, it, expect } from 'vitest';
import {
  describeFile,
  fileKindLabel,
  formatFileSize,
  formatTypeCounts,
  formatVisitRange,
  guessBrowserLabel,
  stageLabel,
  summarizeRows,
  summaryFiles,
  typeNoun,
} from './upload-summary';

describe('guessBrowserLabel', () => {
  it('recognizes the well-known history file names', () => {
    expect(guessBrowserLabel('places.sqlite')).toBe('Firefox');
    expect(guessBrowserLabel('History.db')).toBe('Safari');
    expect(guessBrowserLabel('History')).toBe('Chromium');
  });

  it('does not guess from an arbitrary database name', () => {
    expect(guessBrowserLabel('chrome-history-sample.db')).toBeNull();
  });
});

describe('formatFileSize', () => {
  it('uses a unit that matches the size', () => {
    expect(formatFileSize(512)).toBe('512\u00A0B');
    expect(formatFileSize(1536)).toMatch(/KB$/);
    expect(formatFileSize(2 * 1024 * 1024)).toMatch(/MB$/);
    expect(formatFileSize(10 * 1024 ** 3)).toBe('10\u00A0GB');
    expect(formatFileSize(1.5 * 1024 ** 3)).toBe('1.5\u00A0GB');
  });

  it('treats bad input as zero', () => {
    expect(formatFileSize(undefined)).toBe('0\u00A0B');
    expect(formatFileSize(-5)).toBe('0\u00A0B');
  });
});

describe('stageLabel', () => {
  it('groups worker stages into a short sequence', () => {
    expect(stageLabel('reading')).toBe('Reading the file…');
    expect(stageLabel('collecting')).toBe('Reading history…');
    expect(stageLabel('processing')).toBe('Saving results…');
  });
});

describe('summarizeRows', () => {
  it('counts event types, picks the browser, and records the time range', () => {
    const summary = summarizeRows([
      { eventType: 'Visit', browser: 'Chromium', visitTime: 100 },
      { eventType: 'Visit', browser: 'Chromium', visitTime: 300 },
      { eventType: 'Download', browser: 'Chromium', visitTime: 200 },
    ]);

    expect(summary.total).toBe(3);
    expect(summary.browser).toBe('Chromium');
    expect(summary.eventTypes).toEqual([
      { type: 'Visit', count: 2 },
      { type: 'Download', count: 1 },
    ]);
    expect(summary.earliest).toBe(100);
    expect(summary.latest).toBe(300);
    expect(formatTypeCounts(summary.eventTypes)).toBe('2 visits, 1 download');
    expect(formatVisitRange(summary.earliest, summary.latest)).toBeTruthy();
  });

  it('treats an empty file as zero rows', () => {
    expect(summarizeRows([]).total).toBe(0);
    expect(formatTypeCounts([])).toBe('');
    expect(formatVisitRange(null, null)).toBeNull();
  });
});

describe('typeNoun', () => {
  it('counts artifact rows in plain words', () => {
    expect(typeNoun('Search', 1)).toBe('search');
    expect(typeNoun('Search', 2)).toBe('searches');
    expect(typeNoun('Login', 1)).toBe('login');
    expect(typeNoun('Cookie', 3)).toBe('cookies');
    expect(typeNoun('Form', 1)).toBe('form entry');
    expect(typeNoun('Form', 4)).toBe('form entries');
    expect(typeNoun('Extension', 2)).toBe('extensions');
  });
});

describe('describeFile', () => {
  it('names a file by the single artifact type it holds', () => {
    const summary = { total: 4, browser: 'Chrome', eventTypes: [{ type: 'Login', count: 4 }] };
    expect(describeFile({ name: 'Login Data', size: 10, summary })).toEqual({
      name: 'Login Data',
      size: 10,
      kind: 'Saved logins',
      browser: 'Chrome',
      total: 4,
    });
  });

  it('treats mixed or visit rows as history', () => {
    const summary = {
      total: 3,
      browser: 'Firefox',
      eventTypes: [{ type: 'Visit', count: 2 }, { type: 'Download', count: 1 }],
    };
    expect(describeFile({ name: 'places.sqlite', summary }).kind).toBe('History');
  });
});

describe('fileKindLabel', () => {
  it('reads as a phrase', () => {
    expect(fileKindLabel({ kind: 'History', browser: 'Chrome' })).toBe('Chrome history');
    expect(fileKindLabel({ kind: 'Cookies', browser: 'Firefox' })).toBe('Cookies · Firefox');
    expect(fileKindLabel({ kind: 'Cookies' })).toBe('Cookies');
  });
});

describe('summaryFiles', () => {
  it('prefers the stored file list', () => {
    const files = [{ name: 'a' }];
    expect(summaryFiles({ files, fileName: 'x + y' })).toBe(files);
  });

  it('falls back to the joined name from older saves', () => {
    expect(summaryFiles({ fileName: 'a.db + b' })).toEqual([{ name: 'a.db' }, { name: 'b' }]);
    expect(summaryFiles({})).toEqual([]);
  });
});
