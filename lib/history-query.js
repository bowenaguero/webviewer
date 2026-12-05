import { itemMatchesQuery, parseQuery } from './query';

export function canUseTimeIndex(criteria) {
  if (!criteria || criteria.mode === 'all' || criteria.mode === 'summary') return false;
  if (criteria.q) return false;
  if (criteria.once) return false;
  if (criteria.sort === 'rare') return false;
  const ranges = criteria.ranges || {};
  return !Object.values(ranges).some((range) => range && (range.min != null || range.max != null));
}

export function fieldIndexPlan(criteria) {
  if (!criteria || criteria.mode === 'all' || criteria.regex || criteria.once || criteria.sort === 'rare') {
    return null;
  }
  const ranges = criteria.ranges || {};
  if (Object.values(ranges).some((range) => range && (range.min != null || range.max != null))) {
    return null;
  }
  const parsed = parseQuery(criteria.q || '');
  if (parsed.text || parsed.clauses.length !== 1 || parsed.clauses[0].negate) return null;
  const clause = parsed.clauses[0];
  const value = clause.value.toLowerCase();
  if (clause.field === 'host' || clause.field === 'domain') return { index: 'domainLower', value };
  if (clause.field === 'apex') return { index: 'apexLower', value };
  if (clause.field === 'ext') return { index: 'ext', value };
  if (clause.field === 'type') {
    return { index: 'eventType', value: value.charAt(0).toUpperCase() + value.slice(1) };
  }
  return null;
}

function searchHaystack(row) {
  if (row.searchText) return row.searchText;
  row.searchText = [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventType]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return row.searchText;
}

export function rowMatches(row, criteria) {
  if (!criteria.parsed) criteria.parsed = parseQuery(criteria.q || '');
  const parsed = criteria.parsed;
  if (parsed.text) {
    const haystack = searchHaystack(row);
    if (criteria.regex) {
      if (!criteria._regex) {
        try {
          criteria._regex = new RegExp(parsed.text, 'i');
        } catch {
          criteria._regex = null;
        }
      }
      const matched = criteria._regex ? criteria._regex.test(haystack) : haystack.includes(parsed.text.toLowerCase());
      if (!matched) return false;
    } else if (!haystack.includes(parsed.text.toLowerCase())) {
      return false;
    }
  }
  if (parsed.clauses.length && !itemMatchesQuery(row, { text: '', clauses: parsed.clauses }, { regex: criteria.regex })) {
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
