import { itemMatchesQuery, parseQuery } from './query';
import { spanBounds } from './time';

export function seenMax(criteria) {
  if (criteria?.seen != null) return criteria.seen;
  if (criteria?.once) return 1;
  return null;
}

function searchHaystack(row) {
  if (row.searchText) return row.searchText;
  row.searchText = [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventEntity, row.eventType]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return row.searchText;
}

export function withSpan(criteria, latest) {
  if (!criteria?.span || criteria.span === 'custom') return criteria;
  const bounds = spanBounds(criteria.span, latest);
  if (bounds.start == null) return criteria;
  return { ...criteria, start: bounds.start, end: bounds.end };
}

export function textMatches(row, criteria) {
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
  if (parsed.clauses.length && !itemMatchesQuery(row, { text: '', clauses: parsed.clauses })) {
    return false;
  }
  return !criteria.iocMatcher || Boolean(criteria.iocMatcher.match(row));
}

export function rowMatches(row, criteria) {
  if (!textMatches(row, criteria)) return false;
  if (criteria.types?.length && !criteria.types.includes(row.eventType)) return false;
  const maxSeen = seenMax(criteria);
  if (maxSeen != null && (row.domain_count || 0) > maxSeen) return false;
  if (criteria.start != null && criteria.end != null) {
    if (row.visitTime < criteria.start || row.visitTime > criteria.end) return false;
  }
  for (const [field, range] of Object.entries(criteria.ranges || {})) {
    if (!range) continue;
    const value = row[field];
    if (range.min != null && value < range.min) return false;
    if (range.max != null && value > range.max) return false;
  }
  return true;
}
