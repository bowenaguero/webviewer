import { describe, expect, it } from 'vitest';
import {
  buildTimeline,
  bucketLabel,
  bucketRange,
  chooseBucketMs,
  formatWindow,
  parseWindow,
  serializeWindow,
  zoneDayKey,
} from './timeline';

const HOUR = 60 * 60 * 1000;
const at = (hour: number, minute = 0) => Date.UTC(2026, 0, 20, hour, minute);
const row = (visitTime: number, extra = {}) => ({ visitTime, eventType: 'Visit', url: 'https://example.com', ...extra });
const summary = { earliest: at(0), latest: at(23, 59) };

describe('chooseBucketMs', () => {
  it('picks the smallest step that keeps the chart near 60 bars', () => {
    expect(chooseBucketMs(30 * 60 * 1000)).toBe(60 * 1000);
    expect(chooseBucketMs(24 * HOUR)).toBe(30 * 60 * 1000);
    expect(chooseBucketMs(90 * 24 * HOUR)).toBe(2 * 24 * HOUR);
  });

  it('never returns less than a minute or more than 30 days', () => {
    expect(chooseBucketMs(0)).toBe(60 * 1000);
    expect(chooseBucketMs(10 * 365 * 24 * HOUR)).toBe(30 * 24 * HOUR);
  });
});

describe('buildTimeline', () => {
  it('counts matching rows per bucket across the file', () => {
    const rows = [row(at(1)), row(at(1, 10)), row(at(9)), row(at(23))];
    const timeline = buildTimeline(rows, {}, summary);
    expect(timeline.bucketMs).toBe(30 * 60 * 1000);
    expect(timeline.total).toBe(4);
    expect(timeline.counts[2]).toBe(2);
    expect(timeline.counts[18]).toBe(1);
    expect(timeline.counts.reduce((sum, count) => sum + count, 0)).toBe(4);
  });

  it('applies the search and type filters, and a time window narrows the chart', () => {
    const rows = [row(at(1)), row(at(2), { eventType: 'Download' }), row(at(3), { eventType: 'Download' })];
    const downloads = buildTimeline(rows, { types: ['Download'] }, summary);
    expect(downloads.total).toBe(2);
    const windowed = buildTimeline(rows, { start: at(2), end: at(2, 59) }, summary);
    expect(windowed.total).toBe(1);
    expect(windowed.bucketMs).toBe(60 * 1000);
    expect(windowed.end).toBe(at(2, 59));
  });

  it('does not change the criteria it is given', () => {
    const criteria = { q: 'example' };
    buildTimeline([row(at(1))], criteria, summary);
    expect(criteria).toEqual({ q: 'example' });
  });

  it('returns an empty timeline for an empty file or a window outside the data', () => {
    expect(buildTimeline([], {}, { earliest: null, latest: null }).counts).toEqual([]);
    expect(buildTimeline([row(at(1))], { start: at(23, 30) + 24 * HOUR, end: at(23, 30) + 25 * HOUR }, summary).counts).toEqual([]);
  });
});

describe('bucketRange', () => {
  const timeline = { start: at(0), bucketMs: 30 * 60 * 1000, counts: new Array(48).fill(0) };

  it('covers the first bucket start to the last bucket end, in either drag direction', () => {
    expect(bucketRange(timeline, 2, 4)).toEqual({ start: at(1), end: at(2, 30) - 1 });
    expect(bucketRange(timeline, 4, 2)).toEqual({ start: at(1), end: at(2, 30) - 1 });
  });

  it('clamps to the chart', () => {
    expect(bucketRange(timeline, -3, 99)).toEqual({ start: at(0), end: at(24) - 1 });
  });
});

describe('labels', () => {
  it('formats a window with the zone once and the date once when it is a single day', () => {
    expect(formatWindow(at(14), at(16, 30), 'utc')).toBe('2026-01-20 14:00 – 16:30 UTC');
    expect(formatWindow(at(22), at(26), 'utc')).toBe('2026-01-20 22:00 – 2026-01-21 02:00 UTC');
  });

  it('labels a bucket by its time range, or by its date when buckets are days', () => {
    const half = { start: at(1), bucketMs: 30 * 60 * 1000 };
    expect(bucketLabel(half, 1, 'utc')).toBe('2026-01-20 01:30 – 01:59 UTC');
    expect(bucketLabel({ start: at(0), bucketMs: 24 * HOUR }, 1, 'utc')).toBe('2026-01-21');
  });

  it('reads day keys in the chosen zone', () => {
    expect(zoneDayKey(at(23, 30), 'utc')).toBe('2026-01-20');
  });
});

describe('window param', () => {
  it('round-trips and rejects junk', () => {
    expect(parseWindow(serializeWindow({ start: 10, end: 20 }))).toEqual({ start: 10, end: 20 });
    expect(parseWindow('20-10')).toBeNull();
    expect(parseWindow('abc')).toBeNull();
    expect(parseWindow(null)).toBeNull();
    expect(serializeWindow(null)).toBe('');
  });
});
