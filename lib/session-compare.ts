import { searchTermOf } from './search-terms';
import type { HistoryRow } from './types';
import { isVisitLike } from './types';

// What one history leaves behind that another history can be matched against.
// Only names are kept (sites, page addresses, file names, extension names, search
// words), never cookie or login values.

export interface Seen {
  count: number;
  first: number;
  last: number;
}

export interface PageSeen extends Seen {
  site: string;
  title?: string;
}

export interface NamedSeen extends Seen {
  label: string;
}

export interface SessionProfile {
  rows: number;
  first: number;
  last: number;
  sites: Map<string, Seen>;
  pages: Map<string, PageSeen>;
  downloads: Map<string, NamedSeen>;
  extensions: Map<string, NamedSeen>;
  searches: Map<string, Seen>;
  // True when the page list stopped growing to keep memory bounded.
  pagesCapped: boolean;
}

export const PAGE_LIMIT = 400_000;
const EARLIEST = Date.UTC(1993, 0, 1);
const WEB = /^https?:\/\//i;

export function createProfile(): SessionProfile {
  return {
    rows: 0,
    first: 0,
    last: 0,
    sites: new Map(),
    pages: new Map(),
    downloads: new Map(),
    extensions: new Map(),
    searches: new Map(),
    pagesCapped: false,
  };
}

function touch<T extends Seen>(map: Map<string, T>, key: string, time: number, make: () => T) {
  const found = map.get(key);
  if (!found) {
    const created = make();
    created.count = 1;
    created.first = time;
    created.last = time;
    map.set(key, created);
    return created;
  }
  found.count += 1;
  if (time) {
    if (!found.first || time < found.first) found.first = time;
    if (time > found.last) found.last = time;
  }
  return found;
}

// A page is its address without the query and fragment, so tracking parameters
// do not make the same page look different.
export function pageKey(url: string) {
  const end = url.search(/[?#]/);
  const bare = end < 0 ? url : url.slice(0, end);
  return bare.length > 8 && bare.endsWith('/') ? bare.slice(0, -1) : bare;
}

function siteOf(row: HistoryRow) {
  return (row.apexDomain || row.domain || '').toLowerCase();
}

function usableTime(value: unknown, ceiling: number) {
  const time = Number(value);
  return Number.isFinite(time) && time >= EARLIEST && time <= ceiling ? time : 0;
}

export function addRows(profile: SessionProfile, rows: HistoryRow[], now = Date.now()) {
  const ceiling = now + 86_400_000;
  for (const row of rows) {
    profile.rows += 1;
    const time = usableTime(row.visitTime, ceiling);
    if (time) {
      if (!profile.first || time < profile.first) profile.first = time;
      if (time > profile.last) profile.last = time;
    }

    if (row.eventType === 'Extension') {
      const label = (row.title || row.eventEntity || '').trim();
      const key = (row.eventEntity || label).toLowerCase();
      if (key) touch(profile.extensions, key, time, () => ({ label, count: 0, first: 0, last: 0 }));
      continue;
    }

    if (row.eventType === 'Download') {
      const label = (row.fileName || '').trim();
      const key = (row.fileHash || label).toLowerCase();
      if (key) touch(profile.downloads, key, time, () => ({ label, count: 0, first: 0, last: 0 }));
      continue;
    }

    const term = searchTermOf(row).toLowerCase();
    if (term) touch(profile.searches, term, time, () => ({ count: 0, first: 0, last: 0 }));

    const url = row.url;
    if (!url || !WEB.test(url)) continue;

    if (isVisitLike(row.eventType)) {
      const site = siteOf(row);
      if (site) touch(profile.sites, site, time, () => ({ count: 0, first: 0, last: 0 }));

      const key = pageKey(url).toLowerCase();
      if (profile.pages.has(key) || profile.pages.size < PAGE_LIMIT) {
        touch(profile.pages, key, time, () => ({ site, title: row.title || undefined, count: 0, first: 0, last: 0 }));
      } else {
        profile.pagesCapped = true;
      }
    }
  }
}

export async function buildProfile(
  batches: AsyncIterable<HistoryRow[]>,
  onProgress?: (rows: number) => void,
  signal?: AbortSignal,
) {
  const profile = createProfile();
  for await (const batch of batches) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    addRows(profile, batch);
    onProgress?.(profile.rows);
  }
  return profile;
}

export interface Entry {
  key: string;
  label: string;
  detail?: string;
  a: Seen | null;
  b: Seen | null;
}

export type Side = 'shared' | 'onlyA' | 'onlyB';

export interface Facet {
  shared: Entry[];
  onlyA: Entry[];
  onlyB: Entry[];
}

export type FacetName = 'sites' | 'pages' | 'downloads' | 'extensions' | 'searches';

export interface TimeRelation {
  kind: 'overlap' | 'gap' | 'unknown';
  // Milliseconds of shared time, or of the gap between the two.
  span: number;
}

export interface Comparison {
  facets: Record<FacetName, Facet>;
  // Share of all distinct sites that both histories have, 0 to 1.
  likeness: number;
  // Share of one history's sites that also appear in the other, 0 to 1.
  aInB: number;
  bInA: number;
  time: TimeRelation;
  pagesCapped: boolean;
}

function compareMaps<T extends Seen>(
  a: Map<string, T>,
  b: Map<string, T>,
  describe: (key: string, from: T) => { label: string; detail?: string },
): Facet {
  const shared: Entry[] = [];
  const onlyA: Entry[] = [];
  const onlyB: Entry[] = [];
  for (const [key, left] of a) {
    const right = b.get(key);
    const entry: Entry = { key, ...describe(key, left), a: left, b: right ?? null };
    (right ? shared : onlyA).push(entry);
  }
  for (const [key, right] of b) {
    if (!a.has(key)) onlyB.push({ key, ...describe(key, right), a: null, b: right });
  }
  const total = (entry: Entry) => (entry.a?.count ?? 0) + (entry.b?.count ?? 0);
  const order = (x: Entry, y: Entry) => total(y) - total(x) || x.label.localeCompare(y.label);
  return { shared: shared.sort(order), onlyA: onlyA.sort(order), onlyB: onlyB.sort(order) };
}

function relateTime(a: SessionProfile, b: SessionProfile): TimeRelation {
  if (!a.first || !b.first) return { kind: 'unknown', span: 0 };
  const start = Math.max(a.first, b.first);
  const end = Math.min(a.last, b.last);
  return end >= start ? { kind: 'overlap', span: end - start } : { kind: 'gap', span: start - end };
}

const plainLabel = (key: string) => ({ label: key });

export function compareProfiles(a: SessionProfile, b: SessionProfile): Comparison {
  const sites = compareMaps(a.sites, b.sites, plainLabel);
  const siteTotal = sites.shared.length + sites.onlyA.length + sites.onlyB.length;
  const share = (part: number, whole: number) => (whole ? part / whole : 0);
  return {
    facets: {
      sites,
      pages: compareMaps(a.pages, b.pages, (key, from) => ({
        label: key.replace(/^https?:\/\//, ''),
        detail: from.title,
      })),
      downloads: compareMaps(a.downloads, b.downloads, (key, from) => ({ label: from.label || key })),
      extensions: compareMaps(a.extensions, b.extensions, (key, from) => ({ label: from.label || key })),
      searches: compareMaps(a.searches, b.searches, plainLabel),
    },
    likeness: share(sites.shared.length, siteTotal),
    aInB: share(sites.shared.length, sites.shared.length + sites.onlyA.length),
    bInA: share(sites.shared.length, sites.shared.length + sites.onlyB.length),
    time: relateTime(a, b),
    pagesCapped: a.pagesCapped || b.pagesCapped,
  };
}

export type Verdict = 'none' | 'little' | 'some' | 'high';

export function verdictFor(likeness: number, shared: number): Verdict {
  if (!shared) return 'none';
  if (likeness >= 0.6) return 'high';
  if (likeness >= 0.3) return 'some';
  return 'little';
}

export function matches(entry: Entry, needle: string) {
  if (!needle) return true;
  return entry.label.toLowerCase().includes(needle) || (entry.detail?.toLowerCase().includes(needle) ?? false);
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const iso = (time?: number) => (time ? new Date(time).toISOString() : '');

export function facetCsv(entries: Entry[]) {
  const header = ['name', 'detail', 'a_count', 'a_first', 'a_last', 'b_count', 'b_first', 'b_last'];
  const lines = entries.map((entry) =>
    [
      entry.label,
      entry.detail ?? '',
      entry.a?.count ?? 0,
      iso(entry.a?.first),
      iso(entry.a?.last),
      entry.b?.count ?? 0,
      iso(entry.b?.first),
      iso(entry.b?.last),
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
