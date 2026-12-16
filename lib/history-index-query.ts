import { type HistoryIndex, STAT_FIELDS } from './history-index';
import { annotationIdentity, keyTypeMatches, parseAnnotationKey } from './annotations';
import { type Criteria, seenMax, textMatches } from './history-query';
import { maskForKinds } from './time-sanity';
import { profileMask } from './profiles';
import { sourceMask } from './visit-source';

type Sortable = ArrayLike<number>;

function lowerBound(values: Sortable, target: number) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (values[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low;
}

function upperBound(values: Sortable, target: number) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (values[mid] <= target) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function entryFlags(
  index: HistoryIndex,
  criteria: Pick<Criteria, 'q' | 'iocMatcher'>,
): Uint8Array | null {
  const needsText = criteria.q || criteria.iocMatcher;
  if (!needsText) return null;
  const flags = new Uint8Array(index.entries.length);
  const probe = { q: criteria.q, iocMatcher: criteria.iocMatcher };
  for (let i = 0; i < flags.length; i += 1) {
    if (textMatches(index.entries[i], probe)) flags[i] = 1;
  }
  return flags;
}

function typeMask(index: HistoryIndex, types?: string[]) {
  if (!types?.length) return null;
  const mask = new Uint8Array(index.meta.types.length);
  for (const type of types) {
    const code = index.meta.types.indexOf(type);
    if (code >= 0) mask[code] = 1;
  }
  return mask;
}

function activeRanges(index: HistoryIndex, ranges?: Criteria['ranges']) {
  const active: { values: Uint32Array; min: number; max: number }[] = [];
  for (const field of STAT_FIELDS) {
    const range = ranges?.[field];
    if (!range || (range.min == null && range.max == null)) continue;
    active.push({
      values: index.columns[field],
      min: range.min == null ? -Infinity : range.min,
      max: range.max == null ? Infinity : range.max,
    });
  }
  return active;
}

// Pinned and tagged rows are few, so each key finds its rows by time instead of
// building a key for every row in the index.
export function markedPositions(index: HistoryIndex, keys: string[], found?: Set<string>) {
  const { visitTime, type, entry } = index.columns;
  const marked = new Set<number>();
  for (const key of keys) {
    const parsed = parseAnnotationKey(key);
    if (!parsed) continue;
    const end = upperBound(visitTime, parsed.time);
    for (let i = lowerBound(visitTime, parsed.time); i < end; i += 1) {
      if (!keyTypeMatches(index.meta.types[type[i]], parsed.type)) continue;
      if (annotationIdentity(index.entries[entry[i]]) === parsed.identity) {
        marked.add(i);
        found?.add(key);
      }
    }
  }
  return marked;
}

// Which of these keys name an event that exists in the loaded file.
export function matchedMarkKeys(index: HistoryIndex, keys: string[]) {
  const found = new Set<string>();
  markedPositions(index, keys, found);
  return [...found];
}

export function matchPositions(index: HistoryIndex, criteria: Criteria, flags: Uint8Array | null) {
  const { visitTime, type, entry, flags: timeFlags, source, profile } = index.columns;
  const oddMask = criteria.odd ? maskForKinds(criteria.odd.split(',')) : 0;
  const sourceBits = criteria.src ? sourceMask(criteria.src.split(',')) : 0;
  const profileBits = criteria.prof ? profileMask(criteria.prof) : 0;
  let low = 0;
  let high = index.meta.count;
  if (criteria.start != null && criteria.end != null) {
    low = lowerBound(visitTime, criteria.start);
    high = upperBound(visitTime, criteria.end);
  }
  const mask = typeMask(index, criteria.types);
  const maxSeen = seenMax(criteria);
  const seenValues = index.columns.domain_count;
  const ranges = activeRanges(index, criteria.ranges);
  const marked = criteria.marks ? markedPositions(index, criteria.marks) : null;

  const out = new Uint32Array(Math.max(high - low, 0));
  let size = 0;
  for (let i = low; i < high; i += 1) {
    if (mask && !mask[type[i]]) continue;
    if (flags && !flags[entry[i]]) continue;
    if (oddMask && !(timeFlags[i] & oddMask)) continue;
    if (sourceBits && !(sourceBits & (1 << source[i]))) continue;
    if (profileBits && !(profileBits & (1 << profile[i]))) continue;
    if (marked && !marked.has(i)) continue;
    if (maxSeen != null && seenValues[i] > maxSeen) continue;
    let inRange = true;
    for (const range of ranges) {
      const value = range.values[i];
      if (value < range.min || value > range.max) {
        inRange = false;
        break;
      }
    }
    if (inRange) {
      out[size] = i;
      size += 1;
    }
  }
  return out.subarray(0, size);
}

export function pagePositions(
  positions: Uint32Array,
  { sort, page = 1, per = 15 }: Pick<Criteria, 'sort' | 'page' | 'per'>,
) {
  const offset = (page - 1) * per;
  const last = Math.min(positions.length, offset + per);
  const picked: number[] = [];
  if (sort === 'asc') {
    for (let i = offset; i < last; i += 1) picked.push(positions[i]);
  } else {
    for (let i = offset; i < last; i += 1) picked.push(positions[positions.length - 1 - i]);
  }
  return picked;
}

export function pickPositions(positions: Uint32Array, { sort }: Pick<Criteria, 'sort'>, limit: number) {
  const take = Math.min(positions.length, limit);
  const picked: number[] = new Array(take);
  for (let i = 0; i < take; i += 1) {
    picked[i] = sort === 'asc' ? positions[i] : positions[positions.length - 1 - i];
  }
  return picked;
}

export function countFlagged(index: HistoryIndex, flags: Uint8Array | null) {
  if (!flags) return 0;
  const { entry } = index.columns;
  let count = 0;
  for (let i = 0; i < entry.length; i += 1) count += flags[entry[i]];
  return count;
}

export function summarizeIndex(index: HistoryIndex) {
  const { type, browser, visitTime } = index.columns;
  const typeCounts = new Array(index.meta.types.length).fill(0);
  const browserCounts = new Array(index.meta.browsers.length).fill(0);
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
  const count = visitTime.length;
  return {
    total: count,
    browser: browserName,
    earliest: count ? visitTime[0] : null,
    latest: count ? visitTime[count - 1] : null,
    eventTypes: index.meta.types
      .map((name, code) => ({ type: name, count: typeCounts[code] }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}
