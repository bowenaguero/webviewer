import { itemMatchesQuery, parseQuery } from './query';

export function canUseTimeIndex(criteria) {
  if (!criteria || criteria.mode === 'all' || criteria.mode === 'summary') return false;
  if (criteria.q) return false;
  if (criteria.once) return false;
  if (criteria.sort === 'rare') return false;
  const ranges = criteria.ranges || {};
  return !Object.values(ranges).some((range) => range && (range.min != null || range.max != null));
}

export function rowMatches(row, criteria) {
  if (!criteria.parsed) criteria.parsed = parseQuery(criteria.q || '');
  const parsed = criteria.parsed;
  if ((parsed.text || parsed.clauses.length) && !itemMatchesQuery(row, parsed, { regex: criteria.regex })) {
    return false;
  }
  if (criteria.types?.length && !criteria.types.includes(row.eventType)) return false;
  if (criteria.once && (row.domain_count || 0) > 1) return false;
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

export function orderRows(rows, sort) {
  const copy = [...rows];
  if (sort === 'rare') {
    copy.sort(
      (a, b) => (a.domain_count || 0) - (b.domain_count || 0) || b.visitTime - a.visitTime,
    );
    return copy;
  }
  copy.sort((a, b) => (sort === 'asc' ? a.visitTime - b.visitTime : b.visitTime - a.visitTime));
  return copy;
}

export function pageOf(rows, criteria) {
  if (criteria.mode === 'all') return rows;
  const per = criteria.per || 15;
  const page = criteria.page || 1;
  const start = (page - 1) * per;
  return rows.slice(start, start + per);
}
