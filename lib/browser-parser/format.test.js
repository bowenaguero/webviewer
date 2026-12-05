import { describe, it, expect } from 'vitest';
import { formatDate } from './processing';

describe('formatDate', () => {
  it('prints a full UTC timestamp with a zone label', () => {
    const formatted = formatDate(Date.UTC(2026, 0, 13, 12, 12, 34));
    expect(formatted).toBe('2026-01-13 12:12:34 UTC');
  });

  it('returns non-dates as text', () => {
    expect(formatDate('invalid')).toBe('invalid');
  });
});
