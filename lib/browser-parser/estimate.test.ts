import { describe, it, expect } from 'vitest';
import { estimateTotalRows } from './estimate';

describe('estimateTotalRows', () => {
  it('sums event tables and skips place tables and missing tables', () => {
    const calls: string[] = [];
    const db = {
      exec(query: string) {
        calls.push(query);
        if (query.includes('FROM visits')) return [{ values: [[120]] }];
        if (query.includes('FROM downloads')) return [{ values: [[4]] }];
        if (query.includes('FROM urls') || query.includes('moz_places')) {
          return [{ columns: [], values: [[9999]] }];
        }
        throw new Error('no such table');
      },
    };

    expect(estimateTotalRows(db)).toBe(124);
    expect(calls.some((query) => query.includes('FROM urls'))).toBe(false);
    expect(calls.some((query) => query.includes('moz_places'))).toBe(false);
  });

  it('returns 1 when every count query fails so progress can still divide', () => {
    const db = {
      exec() {
        throw new Error('no such table');
      },
    };

    expect(estimateTotalRows(db)).toBe(1);
  });
});
