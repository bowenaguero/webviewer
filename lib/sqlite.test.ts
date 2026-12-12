import { describe, it, expect } from 'vitest';
import { isJsonHeader, isSqliteHeader } from './sqlite';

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

describe('isJsonHeader', () => {
  it('accepts an object or array, with or without a byte order mark', () => {
    const encode = (text: string) => new TextEncoder().encode(text);
    expect(isJsonHeader(encode('{"addons":[]}'))).toBe(true);
    expect(isJsonHeader(encode('  \n[1]'))).toBe(true);
    expect(isJsonHeader(encode('\uFEFF{"a":1}'))).toBe(true);
    expect(isJsonHeader(encode('SQLite format 3\0'))).toBe(false);
    expect(isJsonHeader(new Uint8Array(0))).toBe(false);
  });
});
