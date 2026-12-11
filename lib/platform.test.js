import { describe, expect, it } from 'vitest';
import { detectOs } from './platform';

describe('detectOs', () => {
  it('recognises desktop systems', () => {
    expect(detectOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130')).toBe('Windows');
    expect(detectOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605')).toBe('macOS');
    expect(detectOs('Mozilla/5.0 (X11; Linux x86_64) Firefox/130')).toBe('Linux');
  });

  it('returns null for phones, tablets and unknown agents', () => {
    expect(detectOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBeNull();
    expect(detectOs('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBeNull();
    expect(detectOs('')).toBeNull();
  });
});
