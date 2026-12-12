import { describe, it, expect } from 'vitest';
import {
  formatFileSize,
  formatTypeCounts,
  formatVisitRange,
  guessBrowserLabel,
  stageLabel,
  summarizeRows,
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
    expect(typeNoun('Login', 1)).toBe('login');
    expect(typeNoun('Cookie', 3)).toBe('cookies');
    expect(typeNoun('Form', 1)).toBe('form entry');
    expect(typeNoun('Form', 4)).toBe('form entries');
    expect(typeNoun('Extension', 2)).toBe('extensions');
  });
});
