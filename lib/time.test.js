import { describe, it, expect } from 'vitest';
import { boundsForZoneRange, formatTimestamp } from './time';

describe('formatTimestamp', () => {
  it('prints UTC with an explicit zone label by default', () => {
    expect(formatTimestamp(Date.UTC(2026, 0, 20, 15, 4, 5))).toBe('2026-01-20 15:04:05 UTC');
  });

  it('returns non-dates unchanged', () => {
    expect(formatTimestamp('invalid')).toBe('invalid');
  });
});

describe('boundsForZoneRange', () => {
  it('treats the selected days as UTC days when the display is UTC', () => {
    const { start, end } = boundsForZoneRange(
      new Date(2026, 0, 20),
      new Date(2026, 0, 20),
      'utc',
    );
    expect(new Date(start).toISOString()).toBe('2026-01-20T00:00:00.000Z');
    expect(new Date(end).toISOString()).toBe('2026-01-20T23:59:59.999Z');
  });
});
