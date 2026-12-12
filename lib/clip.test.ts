import { describe, expect, it } from 'vitest';
import { clip } from './clip';

describe('clip', () => {
  it('leaves short text alone', () => {
    expect(clip('abc', 5)).toBe('abc');
    expect(clip(null, 5)).toBe('');
  });
  it('cuts long text and adds an ellipsis', () => {
    expect(clip('abcdef', 3)).toBe('abc…');
  });
  it('does not split a surrogate pair', () => {
    expect(clip('a😀b', 2)).toBe('a…');
  });
});
