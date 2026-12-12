import { itemMatchesSearch } from './search';

const FIELD_SOURCE = '(-?)(domain|host|apex|url|title|type|ext|referrer):(?:"([^"]*)"|(\\S+))';

export const SEARCH_TAGS = [
  { tag: 'host:', description: 'Site name, matched from the start.', example: 'host:example.com' },
  { tag: 'ext:', description: 'The download extension.', example: 'ext:zip' },
  { tag: 'type:', description: 'Visit, Download, Bookmark, Keyword, Autofill, Login, Cookie, Form, or Extension.', example: 'type:Download' },
  { tag: 'title:', description: 'The page title or download name.', example: 'title:invoice' },
  { tag: 'url:', description: 'Any part of the address.', example: 'url:login' },
  { tag: 'apex:', description: 'The registered domain, matched from the start.', example: 'apex:example.com' },
  { tag: 'referrer:', description: 'The page that linked here.', example: 'referrer:google.com' },
];

const FIELD_LABELS = {
  domain: 'Host',
  host: 'Host',
  apex: 'Apex',
  url: 'URL',
  title: 'Title',
  type: 'Type',
  ext: 'Extension',
  referrer: 'Referrer',
};

export function parseQuery(input) {
  const source = String(input || '');
  const clauses = [];
  const textParts = [];
  let last = 0;

  for (const match of source.matchAll(new RegExp(FIELD_SOURCE, 'gi'))) {
    const before = source.slice(last, match.index).trim();
    if (before) textParts.push(before);
    const value = match[3] != null ? match[3] : match[4];
    if (value) {
      clauses.push({
        negate: match[1] === '-',
        field: match[2].toLowerCase(),
        value,
      });
    }
    last = match.index + match[0].length;
  }

  const tail = source.slice(last).trim();
  if (tail) textParts.push(tail);
  return { clauses, text: textParts.join(' ') };
}

function quoteValue(value) {
  if (/[\s"]/.test(value)) return `"${String(value).replace(/"/g, '')}"`;
  return value;
}

export function formatClause(clause) {
  return `${clause.negate ? '-' : ''}${clause.field}:${quoteValue(clause.value)}`;
}

export function serializeQuery(parsed) {
  return [...(parsed.text ? [parsed.text] : []), ...parsed.clauses.map(formatClause)].join(' ');
}

export function clauseLabel(clause) {
  const name = FIELD_LABELS[clause.field] || clause.field;
  return `${clause.negate ? 'Not ' : ''}${name}: ${clause.value}`;
}

export function appendClause(query, field, value) {
  if (!value) return String(query || '').trim();
  const parsed = parseQuery(query);
  const exists = parsed.clauses.some(
    (clause) =>
      !clause.negate &&
      clause.field === field &&
      clause.value.toLowerCase() === String(value).toLowerCase(),
  );
  if (exists) return serializeQuery(parsed);
  parsed.clauses.push({ negate: false, field, value: String(value) });
  return serializeQuery(parsed);
}

export function mergeQuery(current, typed) {
  const base = parseQuery(current);
  const next = parseQuery(typed);
  const clauses = [...base.clauses];
  for (const clause of next.clauses) {
    const exists = clauses.some(
      (item) =>
        item.negate === clause.negate &&
        item.field === clause.field &&
        item.value.toLowerCase() === clause.value.toLowerCase(),
    );
    if (!exists) clauses.push(clause);
  }
  return serializeQuery({ text: next.text, clauses });
}

export function removeClause(query, index) {
  const parsed = parseQuery(query);
  parsed.clauses.splice(index, 1);
  return serializeQuery(parsed);
}

function extensionOf(item) {
  const name = String(item.fileName || item.filePath || '').split(/[/\\]/).pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function fieldValue(item, field) {
  if (field === 'ext') return extensionOf(item);
  if (field === 'title') return `${item.title || ''} ${item.fileName || ''}`.trim();
  if (field === 'host' || field === 'domain') return item.domain || '';
  if (field === 'apex') return item.apexDomain || '';
  if (field === 'type') return item.eventType || '';
  if (field === 'referrer') return item.referrer || item.additionalFields?.referrer || '';
  if (field === 'url') return item.url || '';
  return '';
}

function matchesValue(haystack, needle, { regex = false, exact = false, prefix = false } = {}) {
  const text = String(haystack);
  const expected = String(needle);
  if (!regex) {
    const left = text.toLowerCase();
    const right = expected.toLowerCase();
    if (exact) return left === right;
    if (prefix) return left.startsWith(right);
    return left.includes(right);
  }
  try {
    const pattern = new RegExp(expected, 'i');
    return exact ? pattern.test(text) && pattern.source.length > 0 : pattern.test(text);
  } catch {
    return text.toLowerCase().includes(expected.toLowerCase());
  }
}

// Free text is always a regular expression. An invalid pattern falls back
// to plain text inside itemMatchesSearch. Field tags stay literal so
// host: keeps a prefix match and type: stays exact. A later query language
// can replace parseQuery and this function without touching the table.
export function itemMatchesQuery(item, query) {
  const parsed = typeof query === 'string' ? parseQuery(query) : query;
  if (parsed.text && !itemMatchesSearch(item, parsed.text, { regex: true })) return false;
  for (const clause of parsed.clauses) {
    const exact = clause.field === 'ext' || clause.field === 'type';
    const prefix = clause.field === 'host' || clause.field === 'domain' || clause.field === 'apex';
    const matched = matchesValue(fieldValue(item, clause.field), clause.value, {
      regex: false,
      exact,
      prefix,
    });
    if (clause.negate ? matched : !matched) return false;
  }
  return true;
}

export function queryNeedles(query) {
  const parsed = typeof query === 'string' ? parseQuery(query) : query;
  const needles = [];
  if (parsed.text) needles.push(parsed.text);
  for (const clause of parsed.clauses) {
    if (!clause.negate && clause.value && clause.field !== 'type' && clause.field !== 'ext') {
      needles.push(clause.value);
    }
  }
  return needles;
}
