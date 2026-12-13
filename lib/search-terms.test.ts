import { describe, expect, it } from 'vitest';
import { itemMatchesQuery } from './query';
import { searchTermFromUrl, searchTermOf } from './search-terms';

describe('searchTermFromUrl', () => {
  it.each([
    ['https://www.google.com/search?q=how+to+wipe+logs&oq=x', 'how to wipe logs'],
    ['https://www.google.co.uk/search?q=cheap%20flights', 'cheap flights'],
    ['https://www.bing.com/search?q=mimikatz+download&form=QBLH', 'mimikatz download'],
    ['https://duckduckgo.com/?q=tor+browser&t=h_', 'tor browser'],
    ['https://search.yahoo.com/search?p=vpn+review', 'vpn review'],
    ['https://yandex.com/search/?text=proxy', 'proxy'],
    ['https://www.youtube.com/results?search_query=lofi', 'lofi'],
    ['https://shop.example.com/search?query=usb+cable', 'usb cable'],
  ])('reads %s', (url, term) => expect(searchTermFromUrl(url)).toBe(term));

  it.each([
    'https://www.google.com/maps/place?q=home',
    'https://example.com/article?q=1',
    'https://example.com/',
    'not a url?q=1',
    'ftp://example.com/search?q=x',
    'https://www.google.com/search?q=',
  ])('ignores %s', (url) => expect(searchTermFromUrl(url)).toBe(''));

  it('caps very long terms', () => {
    expect(searchTermFromUrl(`https://www.google.com/search?q=${'a'.repeat(1000)}`)).toHaveLength(300);
  });
});

describe('searchTermOf', () => {
  it('uses Keyword rows as they are and skips downloads', () => {
    expect(searchTermOf({ eventType: 'Keyword', eventEntity: 'weather' })).toBe('weather');
    expect(searchTermOf({ eventType: 'Download', url: 'https://www.google.com/search?q=x' })).toBe('');
  });

  it('powers the search: clause', () => {
    const row = { eventType: 'Visit' as const, url: 'https://www.bing.com/search?q=Invoice+Scam' };
    expect(itemMatchesQuery(row, 'search:invoice')).toBe(true);
    expect(itemMatchesQuery(row, 'search:*')).toBe(true);
    expect(itemMatchesQuery(row, '-search:invoice')).toBe(false);
    expect(itemMatchesQuery({ eventType: 'Visit', url: 'https://example.com/' }, 'search:*')).toBe(false);
  });
});
