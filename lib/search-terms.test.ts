import { describe, expect, it } from 'vitest';
import { itemMatchesQuery } from './query';
import { queryParams, searchDetails, searchTermFromUrl, searchTermOf } from './search-terms';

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

describe('Google extras (as in Hindsight)', () => {
  it('reads the old #q= fragment and decodes percent escapes', () => {
    expect(searchTermFromUrl('https://www.google.com/#q=caf%C3%A9+r%26d')).toBe('café r&d');
    expect(searchTermFromUrl('https://www.google.com/webhp?hl=en#newwindow=1&q=tor')).toBe('tor');
  });

  it('survives malformed escapes', () => {
    expect(searchTermFromUrl('https://www.google.com/search?q=100%+legit')).toBe('100% legit');
  });

  it('reports typed text, limits and time range', () => {
    const url = 'https://www.google.com/search?q=mimikatz&oq=mimi&as_sitesearch=github.com&as_filetype=pdf&tbs=qdr:w';
    expect(searchDetails(url)).toEqual([
      { label: 'Typed before picking', value: 'mimi' },
      { label: 'Limited to site', value: 'github.com' },
      { label: 'Limited to file type', value: 'pdf' },
      { label: 'Time range', value: 'Past week' },
    ]);
    expect(searchDetails('https://www.bing.com/search?q=x&oq=y')).toEqual([]);
  });

  it('lists every query parameter for any URL', () => {
    expect(queryParams('https://example.com/a?x=1&y=two+words')).toEqual([['x', '1'], ['y', 'two words']]);
    expect(queryParams('https://example.com/a')).toEqual([]);
  });
});

describe('showsSearches', () => {
  it('is on only for a positive search: clause', async () => {
    const { showsSearches } = await import('./query');
    expect(showsSearches('search:*')).toBe(true);
    expect(showsSearches('host:a.com search:vpn')).toBe(true);
    expect(showsSearches('-search:vpn')).toBe(false);
    expect(showsSearches('vpn')).toBe(false);
    expect(showsSearches('', ['Search'])).toBe(true);
    expect(showsSearches('', ['Search', 'Visit'])).toBe(false);
  });
});

describe('embedded times and param: filter', () => {
  it('decodes Unix seconds, milliseconds and Chrome microseconds', async () => {
    const { embeddedTime } = await import('./search-terms');
    const want = Date.UTC(2026, 0, 12, 14, 0, 0);
    expect(embeddedTime(String(want / 1000))).toBe(want);
    expect(embeddedTime(String(want))).toBe(want);
    expect(embeddedTime(String((want + 11644473600000) * 1000))).toBe(want);
    expect(embeddedTime(String(want * 1000))).toBe(want);
    expect(embeddedTime('9999999999999999')).toBeNull();
    expect(embeddedTime('1234567')).toBeNull();
    expect(embeddedTime('0000000001')).toBeNull();
  });

  it('matches a parameter name or name=value', () => {
    const row = { eventType: 'Visit' as const, url: 'https://login.example.com/auth?redirect_uri=https%3A%2F%2Fapp.test%2Fcb&state=abc' };
    expect(itemMatchesQuery(row, 'param:redirect_uri')).toBe(true);
    expect(itemMatchesQuery(row, 'param:state=abc')).toBe(true);
    expect(itemMatchesQuery(row, 'param:state=zzz')).toBe(false);
    expect(itemMatchesQuery(row, '-param:state')).toBe(false);
    expect(itemMatchesQuery({ eventType: 'Visit', url: 'https://example.com/' }, 'param:state')).toBe(false);
  });

  it('adds Hindsight\'s other Google options', () => {
    const url = 'https://www.google.com/search?q=x&sourceid=chrome&safe=active&num=50&pws=0&filter=0&btnl=1&biw=1280&bih=720';
    expect(searchDetails(url).map((d) => d.label)).toEqual([
      'Started from', 'SafeSearch', 'Results per page', 'Personalization', 'Similar results filter', 'Button used', 'Window size',
    ]);
  });
});
