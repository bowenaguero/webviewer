import { describe, it, expect } from 'vitest';
import { boundsForZoneRange, formatGap, formatTimestamp, matchingPreset, presetRange, spanBounds } from './time';

describe('formatTimestamp', () => {
  it('prints UTC with an explicit zone label by default', () => {
    expect(formatTimestamp(Date.UTC(2026, 0, 20, 15, 4, 5))).toBe('2026-01-20 15:04:05 UTC');
  });

  it('returns non-dates unchanged', () => {
    expect(formatTimestamp('invalid')).toBe('invalid');
  });
});

describe('presetRange', () => {
  const latest = new Date(Date.UTC(2026, 0, 20, 11, 0, 0));

  it('ends every preset on the newest event, not on today', () => {
    expect(presetRange('24h', latest)).toEqual({ from: '2026-01-19', to: '2026-01-20' });
    expect(presetRange('7d', latest)).toEqual({ from: '2026-01-14', to: '2026-01-20' });
    expect(presetRange('30d', latest)).toEqual({ from: '2025-12-22', to: '2026-01-20' });
    expect(presetRange('all', latest)).toEqual({ from: null, to: null });
  });

  it('recognizes a preset and treats any other pair as custom', () => {
    expect(matchingPreset(null, null, latest)).toBe('all');
    expect(matchingPreset('2026-01-14', '2026-01-20', latest)).toBe('7d');
    expect(matchingPreset('2026-01-20', '2026-01-20', latest)).toBe(null);
  });
});

describe('spanBounds', () => {
  it('counts back from the newest record', () => {
    const latest = Date.UTC(2026, 0, 20, 15, 0, 0);
    expect(spanBounds('24h', latest)).toEqual({ start: latest - 24 * 60 * 60 * 1000, end: latest });
    expect(spanBounds('7d', latest).start).toBe(latest - 7 * 24 * 60 * 60 * 1000);
    expect(spanBounds('all', latest)).toEqual({ start: null, end: null });
  });
});

describe('boundsForZoneRange', () => {
  it('treats the selected days as UTC days when the display is UTC', () => {
    const { start, end } = boundsForZoneRange(
      new Date(2026, 0, 20),
      new Date(2026, 0, 20),
      'utc',
    );
    expect(new Date(start!).toISOString()).toBe('2026-01-20T00:00:00.000Z');
    expect(new Date(end!).toISOString()).toBe('2026-01-20T23:59:59.999Z');
  });
});

describe('formatGap', () => {
  it('picks the largest unit that reads as a whole number', () => {
    expect(formatGap(0)).toBe('+0 s');
    expect(formatGap(45 * 1000)).toBe('+45 s');
    expect(formatGap(60 * 1000)).toBe('+1 min');
    expect(formatGap(90 * 60 * 1000)).toBe('+2 h');
    expect(formatGap(3 * 24 * 60 * 60 * 1000)).toBe('+3 d');
  });
});
