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

function parseWebUrl(url?: string | null) {
  if (!url || url.length < 8 || (!url.includes('?') && !url.includes('#'))) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed : null;
  } catch {
    return null;
  }
}

function fragmentParams(parsed: URL) {
  return new URLSearchParams(parsed.hash.replace(/^#!?\??/, ''));
}

// The search words in a URL, or '' when it is not a search page.
export function searchTermFromUrl(url?: string | null): string {
  const parsed = parseWebUrl(url);
  if (!parsed) return '';
  const host = parsed.hostname.toLowerCase();
  const engine = ENGINES.find((item) => item.host.test(host));
  if (engine) {
    if (engine.path && !engine.path.test(parsed.pathname)) return '';
    // Google's instant search kept the words after # (google.com/#q=words).
    return firstParam(parsed.searchParams, engine.params) || firstParam(fragmentParams(parsed), engine.params);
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
  if (item.eventType && item.eventType !== 'Visit' && item.eventType !== 'Search') return '';
  // Rows that came from Chromium's keyword table keep the words as their entity.
  if (item.eventType === 'Search' && item.eventEntity && item.eventEntity !== item.url) return clean(item.eventEntity);
  const hit = cache.get(item);
  if (hit !== undefined) return hit;
  const term = searchTermFromUrl(item.url);
  cache.set(item, term);
  return term;
}

export interface QueryDetail {
  label: string;
  value: string;
}

const RANGE_UNITS: Record<string, string> = { s: 'second', n: 'minute', h: 'hour', d: 'day', w: 'week', m: 'month', y: 'year' };

function timeRange(value: string) {
  const match = /^(?:qdr:)?([snhdwmy])(\d{0,9})$/.exec(value);
  if (!match) return '';
  const unit = RANGE_UNITS[match[1]];
  return match[2] ? `Past ${match[2]} ${unit}s` : `Past ${unit}`;
}

// Google adds more than the words: what was typed before a suggestion was
// picked, a site or file type limit, a time range. Other engines add none.
export function searchDetails(url?: string | null): QueryDetail[] {
  const parsed = parseWebUrl(url);
  if (!parsed || !ENGINES[0].host.test(parsed.hostname.toLowerCase())) return [];
  const params = new URLSearchParams(parsed.hash.replace(/^#!?\??/, ''));
  parsed.searchParams.forEach((value, name) => params.set(name, value));
  const words = clean(params.get('q'));
  if (!words) return [];
  const details: QueryDetail[] = [];
  const typed = clean(params.get('oq'));
  if (typed && typed !== words) details.push({ label: 'Typed before picking', value: typed });
  const previous = clean(params.get('pq'));
  if (previous && previous !== words) details.push({ label: 'Previous search', value: previous });
  const site = clean(params.get('as_sitesearch'));
  if (site) details.push({ label: 'Limited to site', value: site });
  const fileType = clean(params.get('as_filetype'));
  if (fileType) details.push({ label: 'Limited to file type', value: fileType });
  const range = timeRange(params.get('as_qdr') || '') || timeRange((params.get('tbs') || '').split(',')[0]);
  if (range) details.push({ label: 'Time range', value: range });
  return details;
}

// Every parameter in the address, in order. Fragments that look like
// key=value pairs count too.
export function queryParams(url?: string | null): [string, string][] {
  const parsed = parseWebUrl(url);
  if (!parsed) return [];
  const pairs: [string, string][] = [];
  parsed.searchParams.forEach((value, name) => pairs.push([name, value]));
  if (/^#!?\??[^=/]+=/.test(parsed.hash)) fragmentParams(parsed).forEach((value, name) => pairs.push([name, value]));
  return pairs;
}
