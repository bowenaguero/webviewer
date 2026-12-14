import { describe, expect, it } from 'vitest';
import { createIndexBuilder } from './history-index';
import { entryFlags, matchPositions } from './history-index-query';
import {
  ALL_TIME_FLAGS,
  TIME_FLAG,
  maskForKinds,
  parseTimeFlagParam,
  rowTimeFlags,
  summarizeTimeFlags,
  timeFlagKinds,
} from './time-sanity';
import type { LooseRow } from './types';

const DAY = 86400000;
const NOW = Date.UTC(2026, 5, 1);
const OK = Date.UTC(2025, 0, 1);

function flagsOf(rows: LooseRow[]) {
  const builder = createIndexBuilder({ now: NOW });
  rows.forEach((row, i) => builder.add({ eventType: 'Visit', browser: 'Chromium', ...row }, i + 1));
  const index = builder.finish('test');
  return rows.map((_, i) => {
    const at = Array.from(index.columns.ids).indexOf(i + 1);
    return index.columns.flags[at];
  });
}

describe('rowTimeFlags', () => {
  it('passes an ordinary time', () => {
    expect(rowTimeFlags({ browser: 'Chromium', eventType: 'Visit' }, OK, NOW)).toBe(0);
  });

  it('flags a visit more than a day in the future but allows a little clock drift', () => {
    expect(rowTimeFlags({ browser: 'Chromium' }, NOW + 2 * DAY, NOW)).toBe(TIME_FLAG.future);
    expect(rowTimeFlags({ browser: 'Chromium' }, NOW + 3600000, NOW)).toBe(0);
  });

  it('flags a time before the browser existed, per browser', () => {
    const chrome2005 = Date.UTC(2005, 0, 1);
    expect(rowTimeFlags({ browser: 'Chromium' }, chrome2005, NOW)).toBe(TIME_FLAG.early);
    expect(rowTimeFlags({ browser: 'Edge' }, chrome2005, NOW)).toBe(TIME_FLAG.early);
    expect(rowTimeFlags({ browser: 'Firefox' }, chrome2005, NOW)).toBe(TIME_FLAG.early);
    expect(rowTimeFlags({ browser: 'Safari' }, chrome2005, NOW)).toBe(0);
    expect(rowTimeFlags({ browser: 'Chromium' }, Date.UTC(2009, 0, 1), NOW)).toBe(0);
  });

  it('calls a zero or unset time missing, not early, except on an extension with no install date', () => {
    expect(rowTimeFlags({ browser: 'Chromium', eventType: 'Visit' }, 0, NOW)).toBe(TIME_FLAG.missing);
    expect(rowTimeFlags({ browser: 'Chromium', eventType: 'Visit', timeFormat: 5 }, 0, NOW)).toBe(TIME_FLAG.missing);
    expect(rowTimeFlags({ browser: 'Chromium', eventType: 'Extension' }, 0, NOW)).toBe(0);
  });

  it('flags a site time inside a Google URL that is more than an hour after the visit', () => {
    const visit = (url: string) => ({ browser: 'Chromium', eventType: 'Visit', url });
    const at = (offset: number) => `https://www.google.com/search?q=x&n=${OK + offset}`;
    expect(rowTimeFlags(visit(at(2 * 3600000)), OK, NOW)).toBe(TIME_FLAG.server);
    expect(rowTimeFlags(visit(at(60000)), OK, NOW)).toBe(0);
    // An old link opened again carries an older time than the visit, which is normal.
    expect(rowTimeFlags(visit(at(-5 * DAY)), OK, NOW)).toBe(0);
    expect(rowTimeFlags(visit(`https://example.com/?n=${OK + 2 * 3600000}`), OK, NOW)).toBe(0);
    expect(rowTimeFlags(visit('https://example.com/google.&n=12345'), OK, NOW)).toBe(0);
  });

  it('flags a download that finished before it started', () => {
    const start = Date.UTC(2025, 0, 1, 12, 0, 0, 750);
    const row = (endTime: string) => ({ eventType: 'Download', browser: 'Chromium', additionalFields: { endTime } });
    expect(rowTimeFlags(row('2025-01-01 11:59:00'), start, NOW)).toBe(TIME_FLAG.download);
    // The end time drops the fraction, so the same second is not a problem.
    expect(rowTimeFlags(row('2025-01-01 12:00:00'), start, NOW)).toBe(0);
    expect(rowTimeFlags(row('2025-01-01 12:05:00'), start, NOW)).toBe(0);
    expect(rowTimeFlags({ eventType: 'Download', browser: 'Chromium' }, start, NOW)).toBe(0);
  });
});

describe('related records', () => {
  it('flags a visit that is earlier than the visit it came from', () => {
    const flags = flagsOf([
      { visitId: 1, visitTime: OK + 60000 },
      { visitId: 2, fromVisit: 1, visitTime: OK },
      { visitId: 3, fromVisit: 1, visitTime: OK + 120000 },
    ]);
    expect(flags[0]).toBe(0);
    expect(flags[1]).toBe(TIME_FLAG.referrer);
    expect(flags[2]).toBe(0);
  });

  it('flags a Firefox download that happened before the visit that led to it', () => {
    const flags = flagsOf([
      { visitId: 7, visitTime: OK + 5000, browser: 'Firefox' },
      { eventType: 'Download', fromVisit: 7, visitTime: OK, browser: 'Firefox' },
    ]);
    expect(flags[1]).toBe(TIME_FLAG.referrer);
  });

  it('tolerates a one second difference between a visit and its parent', () => {
    const flags = flagsOf([
      { visitId: 1, visitTime: OK + 800 },
      { visitId: 2, fromVisit: 1, visitTime: OK },
    ]);
    expect(flags).toEqual([0, 0]);
  });

  it('does not match a parent from another browser', () => {
    const flags = flagsOf([
      { visitId: 1, visitTime: OK + 60000, browser: 'Firefox' },
      { visitId: 2, fromVisit: 1, visitTime: OK, browser: 'Chromium' },
    ]);
    expect(flags).toEqual([0, 0]);
  });

  it('flags the visit where the clock stepped back by more than a day', () => {
    const flags = flagsOf([
      { visitId: 1, visitTime: OK },
      { visitId: 2, visitTime: OK + 1000 },
      { visitId: 3, visitTime: OK - 10 * DAY },
      { visitId: 4, visitTime: OK - 10 * DAY + 1000 },
      { visitId: 5, visitTime: OK + 2000 },
    ]);
    expect(flags).toEqual([0, 0, TIME_FLAG.backwards, 0, 0]);
  });

  it('ignores a small step back', () => {
    const flags = flagsOf([
      { visitId: 1, visitTime: OK },
      { visitId: 2, visitTime: OK - 3600000 },
    ]);
    expect(flags).toEqual([0, 0]);
  });

  it('finds a jump even when rows arrive out of id order', () => {
    const flags = flagsOf([
      { visitId: 3, visitTime: OK - 10 * DAY },
      { visitId: 1, visitTime: OK },
      { visitId: 2, visitTime: OK + 1000 },
    ]);
    expect(flags).toEqual([TIME_FLAG.backwards, 0, 0]);
  });

  it('flags the rows whose timestamp format differs from the rest of their kind', () => {
    const rows: LooseRow[] = Array.from({ length: 5 }, (_, i) => ({ visitTime: OK + i * 1000, timeFormat: 1 }));
    rows.push({ visitTime: OK + 9000, timeFormat: 3 });
    rows.push({ visitTime: OK + 9500 });
    const flags = flagsOf(rows);
    expect(flags.slice(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(flags[5]).toBe(TIME_FLAG.format);
    // A row from an older import that never recorded its format is left alone.
    expect(flags[6]).toBe(0);
  });

  it('does not compare formats across event types', () => {
    const flags = flagsOf([
      { eventType: 'Visit', visitTime: OK, timeFormat: 1 },
      { eventType: 'Visit', visitTime: OK + 1, timeFormat: 1 },
      { eventType: 'Form', visitTime: OK + 2, timeFormat: 2 },
      { eventType: 'Form', visitTime: OK + 3, timeFormat: 2 },
    ]);
    expect(flags).toEqual([0, 0, 0, 0]);
  });

  it('leaves an unset time out of the format check', () => {
    const flags = flagsOf([
      { visitTime: OK, timeFormat: 1 },
      { visitTime: OK + 1, timeFormat: 1 },
      { visitTime: 0, timeFormat: 5 },
    ]);
    expect(flags).toEqual([0, 0, TIME_FLAG.missing]);
  });

  it('names no odd one out when no format has a majority', () => {
    const flags = flagsOf([
      { visitTime: OK, timeFormat: 1 },
      { visitTime: OK + 1, timeFormat: 2 },
    ]);
    expect(flags).toEqual([0, 0]);
  });
});

describe('summaries and filters', () => {
  const rows: LooseRow[] = [
    { visitId: 1, visitTime: OK },
    { visitId: 2, visitTime: NOW + 5 * DAY },
    { visitId: 3, visitTime: Date.UTC(2001, 0, 1) },
    { visitId: 4, visitTime: NOW + 6 * DAY },
  ];

  it('counts each kind and bounds it by time', () => {
    const builder = createIndexBuilder({ now: NOW });
    rows.forEach((row, i) => builder.add({ eventType: 'Visit', browser: 'Chromium', ...row }, i + 1));
    const index = builder.finish('s');
    const summary = summarizeTimeFlags(index.columns.flags, index.columns.visitTime);
    expect(summary.flagged).toBe(3);
    const future = summary.kinds.find((entry) => entry.kind === 'future')!;
    expect(future).toMatchObject({ count: 2, first: NOW + 5 * DAY, last: NOW + 6 * DAY });
    expect(summary.kinds.find((entry) => entry.kind === 'early')?.count).toBe(1);
  });

  it('narrows a query to the chosen kinds', () => {
    const builder = createIndexBuilder({ now: NOW });
    rows.forEach((row, i) => builder.add({ eventType: 'Visit', browser: 'Chromium', ...row }, i + 1));
    const index = builder.finish('s');
    const run = (odd?: string) =>
      matchPositions(index, { odd }, entryFlags(index, {})).length;
    expect(run()).toBe(4);
    expect(run('any')).toBe(3);
    expect(run('future')).toBe(2);
    expect(run('early')).toBe(1);
    expect(run('early,future')).toBe(3);
    expect(run('download')).toBe(0);
  });

  it('parses and masks filter ids, dropping unknown ones', () => {
    expect(parseTimeFlagParam('future,bogus,early')).toBe('future,early');
    expect(parseTimeFlagParam('any')).toBe('any');
    expect(parseTimeFlagParam(null)).toBe('');
    expect(maskForKinds(['any'])).toBe(ALL_TIME_FLAGS);
    expect(maskForKinds(['format', 'nope'])).toBe(TIME_FLAG.format);
    expect(timeFlagKinds(TIME_FLAG.future | TIME_FLAG.download)).toEqual(['future', 'download']);
  });
});
