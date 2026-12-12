import { describe, expect, it } from 'vitest';
import { urlRegions } from './url-regions';

describe('urlRegions', () => {
  it('splits scheme, host and the rest', () => {
    const text = 'https://example.com/a/b?x=1';
    const regions = urlRegions(text)!;
    expect(regions.map((r) => text.slice(r.start, r.end))).toEqual(['https://', 'example.com', '/a/b?x=1']);
  });

  it('omits the rest when the URL has only a host', () => {
    expect(urlRegions('https://example.com')).toHaveLength(2);
  });

  it('returns null for text that is not a URL', () => {
    expect(urlRegions('INV-20418')).toBeNull();
    expect(urlRegions('cdefghijklmnop')).toBeNull();
  });
});
