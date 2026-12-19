import type { HistoryIndex, IndexEntry } from './history-index';
import { fileKind } from './file-types';
import { type Finding, downloadFindings } from './look-first';
import { searchTermOf } from './search-terms';
import { TIME_FLAG } from './time-sanity';
import { calendarDayKey, utcDayKey } from './time';
import type { TimeZoneMode } from './types';

// The overview is the TLDR of one file: what it holds, who it visited most, when the person
// browsed, and the newest downloads, extensions and searches. It reads the column index, so a
// multi-million row file answers in one pass and only the few rows it names are read by id.

export const TOP_SITES = 8;
export const RECENT_ITEMS = 5;

const HOUR_MS = 60 * 60 * 1000;
// A visit with one of these flags has no usable time, so it takes no part in the span or the habits.
const UNUSABLE_TIME = TIME_FLAG.missing | TIME_FLAG.future | TIME_FLAG.early;
const INTERNAL_PAGE = /^(about|chrome|chrome-extension|chrome-untrusted|brave|edge|moz-extension|opera|vivaldi|view-source|devtools|file|data|blob):/i;

export interface TopSite {
  host: string;
  visits: number;
  pages: number;
  last: number;
}

export interface OverviewDownload {
  id: number;
  time: number;
  name: string;
  host: string;
  kind: string;
  runs: boolean;
}

export interface OverviewExtension {
  id: number;
  time: number;
  name: string;
  status?: string;
  version?: string;
}

export interface OverviewSearch {
  term: string;
  time: number;
}

export interface Overview {
  total: number;
  browser: string | null;
  earliest: number | null;
  latest: number | null;
  visits: number;
  sites: number;
  onceSites: number;
  topSites: TopSite[];
  // Visits and searches per hour: [hour, count, hour, count, ...] with hour = time / 3600000.
  hourly: number[];
  counts: { type: string; count: number }[];
  downloads: {
    total: number;
    runnable: number;
    kinds: { label: string; count: number }[];
    recent: OverviewDownload[];
  };
  extensions: { total: number; recent: OverviewExtension[] };
  searches: { total: number; distinct: number; recent: OverviewSearch[] };
  // What to open first. The worker adds extension findings once it has read those rows.
  findings: Finding[];
}

const isVisitType = (name: string) => name === 'Visit' || name === 'Search';

function typeCode(index: HistoryIndex, name: string) {
  return index.meta.types.indexOf(name);
}

function extensionOf(entry: IndexEntry) {
  const name = entry.fileName || entry.filePath || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function isPage(entry: IndexEntry) {
  if (entry.url && INTERNAL_PAGE.test(entry.url)) return false;
  const host = entry.apexDomain || entry.domain;
  return Boolean(host) && host !== 'Unknown';
}

// Rows are sorted by time, so the newest are at the end. Walks back and hands each position of one
// type to the callback until it says stop.
function newest(index: HistoryIndex, code: number, each: (position: number) => boolean | void) {
  if (code < 0) return;
  const { type } = index.columns;
  for (let i = type.length - 1; i >= 0; i -= 1) {
    if (type[i] === code && each(i) === false) return;
  }
}

function summarizeSites(index: HistoryIndex, visitCodes: Set<number>) {
  const { type, entry, visitTime, flags, apex_domain_unique_urls: unique } = index.columns;
  const perEntry = new Uint32Array(index.entries.length);
  const lastByEntry = new Float64Array(index.entries.length);
  const pagesByEntry = new Uint32Array(index.entries.length);
  let visits = 0;
  let earliest: number | null = null;
  let latest: number | null = null;
  // A file with no visits (only logins, say) still gets a span, from whatever rows it has.
  let anyEarliest: number | null = null;
  let anyLatest: number | null = null;
  const hourly: number[] = [];

  for (let i = 0; i < type.length; i += 1) {
    const time = flags[i] & UNUSABLE_TIME ? 0 : visitTime[i];
    if (time > 0) {
      if (anyEarliest == null) anyEarliest = time;
      anyLatest = time;
    }
    if (!visitCodes.has(type[i])) continue;
    if (time > 0) {
      if (earliest == null) earliest = time;
      latest = time;
    }
    const code = entry[i];
    perEntry[code] += 1;
    if (time > lastByEntry[code]) lastByEntry[code] = time;
    if (unique[i] > pagesByEntry[code]) pagesByEntry[code] = unique[i];
    visits += 1;
    if (time > 0) {
      const hour = Math.floor(time / HOUR_MS);
      if (hourly.length && hourly[hourly.length - 2] === hour) hourly[hourly.length - 1] += 1;
      else hourly.push(hour, 1);
    }
  }

  const bySite = new Map<string, TopSite>();
  for (let code = 0; code < perEntry.length; code += 1) {
    if (!perEntry[code]) continue;
    const item = index.entries[code];
    if (!isPage(item)) continue;
    const host = (item.apexDomain || item.domain) as string;
    const site = bySite.get(host) || { host, visits: 0, pages: 0, last: 0 };
    site.visits += perEntry[code];
    site.pages = Math.max(site.pages, pagesByEntry[code]);
    site.last = Math.max(site.last, lastByEntry[code]);
    bySite.set(host, site);
  }
  const sites = [...bySite.values()];
  sites.sort((a, b) => b.visits - a.visits || b.last - a.last || a.host.localeCompare(b.host));
  return {
    visits,
    earliest: earliest ?? anyEarliest,
    latest: latest ?? anyLatest,
    hourly,
    sites: sites.length,
    onceSites: sites.filter((site) => site.visits === 1).length,
    topSites: sites.slice(0, TOP_SITES),
  };
}

function summarizeDownloads(index: HistoryIndex) {
  const { entry, visitTime } = index.columns;
  const code = typeCode(index, 'Download');
  const kinds = new Map<string, number>();
  let total = 0;
  let runnable = 0;
  const recent: OverviewDownload[] = [];
  const typeColumn = index.columns.type;
  for (let i = 0; i < typeColumn.length; i += 1) {
    if (typeColumn[i] !== code) continue;
    total += 1;
    const kind = fileKind(extensionOf(index.entries[entry[i]]));
    const label = kind?.label || 'Other';
    kinds.set(label, (kinds.get(label) || 0) + 1);
    if (kind?.runs) runnable += 1;
  }
  newest(index, code, (position) => {
    const item = index.entries[entry[position]];
    const kind = fileKind(extensionOf(item));
    recent.push({
      id: index.columns.ids[position],
      time: visitTime[position],
      name: item.fileName || item.title || item.filePath || item.url || 'Download',
      host: item.domain && item.domain !== 'Unknown' ? item.domain : '',
      kind: kind?.label || 'Other',
      runs: Boolean(kind?.runs),
    });
    return recent.length < RECENT_ITEMS;
  });
  return {
    total,
    runnable,
    kinds: [...kinds].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    recent,
  };
}

function summarizeExtensions(index: HistoryIndex) {
  const { entry, visitTime, ids } = index.columns;
  const code = typeCode(index, 'Extension');
  const recent: OverviewExtension[] = [];
  let total = 0;
  for (let i = 0; i < index.columns.type.length; i += 1) if (index.columns.type[i] === code) total += 1;
  newest(index, code, (position) => {
    const item = index.entries[entry[position]];
    recent.push({
      id: ids[position],
      time: visitTime[position],
      name: item.title || item.eventEntity || 'Extension',
    });
    return recent.length < RECENT_ITEMS;
  });
  return { total, recent };
}

function summarizeSearches(index: HistoryIndex) {
  const { entry, visitTime, type } = index.columns;
  const codes = new Set(['Search', 'Keyword'].map((name) => typeCode(index, name)).filter((code) => code >= 0));
  const terms = new Map<number, string>();
  const termOf = (code: number) => {
    let term = terms.get(code);
    if (term === undefined) {
      term = searchTermOf(index.entries[code]);
      terms.set(code, term);
    }
    return term;
  };
  const seen = new Set<string>();
  const recent: OverviewSearch[] = [];
  let total = 0;
  for (let i = type.length - 1; i >= 0; i -= 1) {
    if (!codes.has(type[i])) continue;
    const term = termOf(entry[i]);
    if (!term) continue;
    total += 1;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (recent.length < RECENT_ITEMS) recent.push({ term, time: visitTime[i] });
  }
  return { total, distinct: seen.size, recent };
}

export function buildOverview(index: HistoryIndex): Overview {
  const visitCodes = new Set(
    index.meta.types.map((name, code) => (isVisitType(name) ? code : -1)).filter((code) => code >= 0),
  );
  const typeCounts = new Array(index.meta.types.length).fill(0);
  const browserCounts = new Array(index.meta.browsers.length).fill(0);
  const { type, browser } = index.columns;
  for (let i = 0; i < type.length; i += 1) {
    typeCounts[type[i]] += 1;
    browserCounts[browser[i]] += 1;
  }
  let browserName: string | null = null;
  let best = 0;
  browserCounts.forEach((count, code) => {
    if (index.meta.browsers[code] && count > best) {
      browserName = index.meta.browsers[code];
      best = count;
    }
  });
  const sites = summarizeSites(index, visitCodes);
  return {
    total: index.meta.count,
    browser: browserName,
    earliest: sites.earliest,
    latest: sites.latest,
    visits: sites.visits,
    sites: sites.sites,
    onceSites: sites.onceSites,
    topSites: sites.topSites,
    hourly: sites.hourly,
    counts: index.meta.types
      .map((name, code) => ({ type: name, count: typeCounts[code] }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count),
    downloads: summarizeDownloads(index),
    extensions: summarizeExtensions(index),
    searches: summarizeSearches(index),
    findings: downloadFindings(index),
  };
}

export interface Habits {
  hours: number[];
  weekdays: number[];
  busiestHour: number | null;
  busiestWeekday: number | null;
  days: number;
  busiestDay: { key: string; count: number } | null;
}

// Hours and weekdays depend on the time zone the person reads the file in, so the worker sends
// UTC hours and this folds them into the zone on the page.
export function readHabits(hourly: number[], zone: TimeZoneMode): Habits {
  const hours = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  const days = new Map<string, number>();
  for (let i = 0; i < hourly.length; i += 2) {
    const date = new Date(hourly[i] * HOUR_MS);
    const count = hourly[i + 1];
    const hour = zone === 'local' ? date.getHours() : date.getUTCHours();
    const weekday = zone === 'local' ? date.getDay() : date.getUTCDay();
    const key = (zone === 'local' ? calendarDayKey(date) : utcDayKey(date)) as string;
    hours[hour] += count;
    weekdays[weekday] += count;
    days.set(key, (days.get(key) || 0) + count);
  }
  const peak = (values: number[]) => {
    const top = Math.max(...values);
    return top > 0 ? values.indexOf(top) : null;
  };
  let busiestDay: Habits['busiestDay'] = null;
  for (const [key, count] of days) {
    if (!busiestDay || count > busiestDay.count || (count === busiestDay.count && key > busiestDay.key)) {
      busiestDay = { key, count };
    }
  }
  return {
    hours,
    weekdays,
    busiestHour: peak(hours),
    busiestWeekday: peak(weekdays),
    days: days.size,
    busiestDay,
  };
}

export function hourLabel(hour: number) {
  if (hour === 0) return '12 am';
  if (hour === 12) return '12 pm';
  return hour < 12 ? `${hour} am` : `${hour - 12} pm`;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "3 years, 2 months", "5 weeks", "9 days": the span of a file in the words a person would use.
export function describeSpan(earliest: number | null, latest: number | null) {
  if (earliest == null || latest == null) return '';
  const days = Math.max(1, Math.round((latest - earliest) / (24 * HOUR_MS)) + 1);
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  if (days < 730) return `${Math.round(days / 30.4)} months`;
  return `${Math.round(days / 365.25)} years`;
}
