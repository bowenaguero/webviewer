import { type ParsedQuery, itemMatchesQuery, parseQuery } from './query';
import { spanBounds } from './time';
import type { HistoryRow, LooseRow } from './types';

export interface RangeBounds {
  min?: number | null;
  max?: number | null;
}

export interface IocMatcher {
  match(row: unknown): unknown;
}

export interface Criteria {
  mode?: string;
  q?: string;
  sort?: 'asc' | 'desc' | string;
  page?: number;
  per?: number;
  types?: string[];
  seen?: number | null;
  once?: boolean;
  span?: string | null;
  start?: number | null;
  end?: number | null;
  ranges?: Record<string, RangeBounds | null | undefined>;
  ioc?: { version: number } | null;
  marks?: string[] | null;
  // Timestamp check kinds to show, as view-state ids. Empty or missing shows every row.
  odd?: string | null;
  // Visit source kinds to show, as view-state ids. Empty or missing shows every row.
  src?: string | null;
  // Profile codes to show, as view-state ids. Empty or missing shows every profile.
  prof?: string | null;
  iocMatcher?: IocMatcher | null;
  parsed?: ParsedQuery;
  _regex?: RegExp | null;
  _regexSource?: string;
}

type SearchableRow = LooseRow & { searchText?: string };

export function seenMax(criteria?: Criteria | null) {
  if (criteria?.seen != null) return criteria.seen;
  if (criteria?.once) return 1;
  return null;
}

function searchHaystack(row: SearchableRow): string {
  if (row.searchText) return row.searchText;
  row.searchText = [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventEntity, row.eventType]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return row.searchText;
}

export function withSpan(criteria: Criteria, latest: number | null) {
  if (!criteria?.span || criteria.span === 'custom') return criteria;
  const bounds = spanBounds(criteria.span, latest ?? 0);
  if (bounds.start == null) return criteria;
  return { ...criteria, start: bounds.start, end: bounds.end };
}

export function textMatches(row: SearchableRow, criteria: Criteria) {
  if (!criteria.parsed) criteria.parsed = parseQuery(criteria.q || '');
  const parsed = criteria.parsed;
  if (parsed.text) {
    const haystack = searchHaystack(row);
    if (criteria._regexSource !== parsed.text) {
      criteria._regexSource = parsed.text;
      try {
        criteria._regex = new RegExp(parsed.text, 'i');
      } catch {
        criteria._regex = null;
      }
    }
    const matched = criteria._regex
      ? criteria._regex.test(haystack)
      : haystack.includes(parsed.text.toLowerCase());
    if (criteria._regex) criteria._regex.lastIndex = 0;
    if (!matched) return false;
  }
  if (parsed.clauses.length && !itemMatchesQuery(row as Partial<HistoryRow>, { text: '', clauses: parsed.clauses })) {
    return false;
  }
  return !criteria.iocMatcher || Boolean(criteria.iocMatcher.match(row));
}

export function rowMatches(row: SearchableRow, criteria: Criteria) {
  if (!textMatches(row, criteria)) return false;
  if (criteria.types?.length && !criteria.types.includes(row.eventType as string)) return false;
  const maxSeen = seenMax(criteria);
  if (maxSeen != null && (row.domain_count || 0) > maxSeen) return false;
  if (criteria.start != null && criteria.end != null) {
    if ((row.visitTime as number) < criteria.start || (row.visitTime as number) > criteria.end) return false;
  }
  for (const [field, range] of Object.entries(criteria.ranges || {})) {
    if (!range) continue;
    const value = (row as Record<string, number>)[field];
    if (range.min != null && value < range.min) return false;
    if (range.max != null && value > range.max) return false;
  }
  return true;
}
