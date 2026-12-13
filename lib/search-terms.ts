import type { HistoryRow } from './types';

type Item = Partial<HistoryRow> | null | undefined;

// Query parameters that carry the words someone typed, by search engine.
// Matching is on the host with its subdomains (so www.google.co.uk matches google.).
const ENGINES: { host: RegExp; params: string[]; path?: RegExp }[] = [
  { host: /(^|\.)google\.[a-z.]+$/, params: ['q'], path: /^\/(search|webhp|images|maps)?\/?$/ },
  { host: /(^|\.)bing\.com$/, params: ['q'], path: /^\/(search|images|videos|news|maps)/ },
  { host: /(^|\.)duckduckgo\.com$/, params: ['q'] },
  { host: /(^|\.)search\.yahoo\.com$/, params: ['p', 'q'] },
  { host: /(^|\.)yandex\.[a-z.]+$/, params: ['text'] },
  { host: /(^|\.)baidu\.com$/, params: ['wd', 'word'] },
  { host: /(^|\.)ecosia\.org$/, params: ['q'] },
  { host: /(^|\.)brave\.com$/, params: ['q'] },
  { host: /(^|\.)startpage\.com$/, params: ['query', 'q'] },
  { host: /(^|\.)qwant\.com$/, params: ['q'] },
  { host: /(^|\.)(youtube|github|reddit|amazon|ebay|wikipedia)\.[a-z.]+$/, params: ['search_query', 'q', 'k', '_nkw', 'search'] },
];

// Any other site: a search page has a path hinting at search and a common query parameter.
const GENERIC_PATH = /(^|[/._-])(search|results?|find|query)([/._-]|$)/i;
const GENERIC_PARAMS = ['q', 'query', 'search', 'search_query', 'keyword', 'keywords', 'term', 's'];

const MAX_TERM = 300;
const cache = new WeakMap<object, string>();

function clean(value: string | null) {
  const text = (value || '').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, MAX_TERM) : '';
}

function firstParam(params: URLSearchParams, names: string[]) {
  for (const name of names) {
    const value = clean(params.get(name));
    if (value) return value;
  }
  return '';
}

// The search words in a URL, or '' when it is not a search page.
export function searchTermFromUrl(url?: string | null): string {
  if (!url || url.length < 8 || !url.includes('?')) return '';
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
  const host = parsed.hostname.toLowerCase();
  const engine = ENGINES.find((item) => item.host.test(host));
  if (engine) {
    if (engine.path && !engine.path.test(parsed.pathname)) return '';
    return firstParam(parsed.searchParams, engine.params);
  }
  if (!GENERIC_PATH.test(parsed.pathname)) return '';
  return firstParam(parsed.searchParams, GENERIC_PARAMS);
}

// What the row was a search for. Keyword rows already hold the words; visits
// are read from the address. Cached per object, so a query that runs once per
// distinct index entry never parses the same URL twice.
export function searchTermOf(item: Item): string {
  if (!item) return '';
  if (item.eventType === 'Keyword') return clean(item.eventEntity || '');
  if (item.eventType && item.eventType !== 'Visit') return '';
  const hit = cache.get(item);
  if (hit !== undefined) return hit;
  const term = searchTermFromUrl(item.url);
  cache.set(item, term);
  return term;
}
