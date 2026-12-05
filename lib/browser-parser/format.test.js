import { describe, it, expect } from 'vitest';
import { formatDate } from './processing';

describe('formatDate', () => {
  it('prints a full local timestamp including seconds', () => {
    const formatted = formatDate(new Date(2026, 0, 13, 12, 12, 34).getTime());
    expect(formatted).toBe('2026-01-13 12:12:34');
  });

  it('returns non-dates as text', () => {
    expect(formatDate('invalid')).toBe('invalid');
  });
});
