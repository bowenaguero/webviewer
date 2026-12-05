import { describe, it, expect } from 'vitest';
import { isSqliteHeader } from './sqlite';

describe('isSqliteHeader', () => {
  it('accepts a SQLite database header', () => {
    const bytes = new TextEncoder().encode('SQLite format 3\0extra');
    expect(isSqliteHeader(bytes)).toBe(true);
  });

  it('rejects other files', () => {
    expect(isSqliteHeader(new TextEncoder().encode('not a database'))).toBe(false);
    expect(isSqliteHeader(new Uint8Array(0))).toBe(false);
  });
});
