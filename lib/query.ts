import { itemMatchesSearch } from './search';
import { paramsTextOf, searchTermOf } from './search-terms';
import type { HistoryRow } from './types';

export type QueryField = 'domain' | 'host' | 'apex' | 'url' | 'title' | 'type' | 'ext' | 'referrer' | 'search' | 'param';

export interface QueryClause {
  negate: boolean;
  field: QueryField;
  value: string;
}

export interface ParsedQuery {
  clauses: QueryClause[];
  text: string;
}

interface MatchOptions {
  regex?: boolean;
  exact?: boolean;
  prefix?: boolean;
}

const FIELD_SOURCE = '(-?)(domain|host|apex|url|title|type|ext|referrer|search|param):(?:"([^"]*)"|(\\S+))';

export const SEARCH_TAGS: { tag: string; description: string; example: string }[] = [
  { tag: 'host:', description: 'Site name, matched from the start.', example: 'host:example.com' },
  { tag: 'ext:', description: 'The download extension.', example: 'ext:zip' },
  { tag: 'type:', description: 'Visit, Search, Download, Bookmark, Autofill, Login, Cookie, Form, Extension, or Setting.', example: 'type:Download' },
  { tag: 'title:', description: 'The page title or download name.', example: 'title:invoice' },
  { tag: 'url:', description: 'Any part of the address.', example: 'url:login' },
  { tag: 'apex:', description: 'The registered domain, matched from the start.', example: 'apex:example.com' },
  { tag: 'search:', description: 'What was searched for, read from Google, Bing, DuckDuckGo and other search pages. search:* lists every search.', example: 'search:invoice' },
  { tag: 'param:', description: 'A name or name=value in the address query string.', example: 'param:redirect_uri' },
  { tag: 'referrer:', description: 'The page that linked here.', example: 'referrer:google.com' },
];

const FIELD_LABELS: Record<string, string> = {
  domain: 'Host',
  host: 'Host',
  apex: 'Apex',
  url: 'URL',
  title: 'Title',
  type: 'Type',
  ext: 'Extension',
  referrer: 'Referrer',
  search: 'Searched for',
  param: 'Parameter',
};

export function parseQuery(input?: string | null): ParsedQuery {
  const source = String(input || '');
  const clauses: QueryClause[] = [];
  const textParts: string[] = [];
  let last = 0;

  for (const match of source.matchAll(new RegExp(FIELD_SOURCE, 'gi'))) {
    const before = source.slice(last, match.index).trim();
    if (before) textParts.push(before);
    const value = match[3] != null ? match[3] : match[4];
    if (value) {
      clauses.push({
        negate: match[1] === '-',
        field: match[2].toLowerCase() as QueryField,
        value,
      });
    }
    last = match.index + match[0].length;
  }

  const tail = source.slice(last).trim();
  if (tail) textParts.push(tail);
  return { clauses, text: textParts.join(' ') };
}

function quoteValue(value: string) {
  if (/[\s"]/.test(value)) return `"${String(value).replace(/"/g, '')}"`;
  return value;
}

export function formatClause(clause: QueryClause) {
  return `${clause.negate ? '-' : ''}${clause.field}:${quoteValue(clause.value)}`;
}

export function serializeQuery(parsed: ParsedQuery) {
  return [...(parsed.text ? [parsed.text] : []), ...parsed.clauses.map(formatClause)].join(' ');
}

export function clauseLabel(clause: QueryClause) {
  const name = FIELD_LABELS[clause.field] || clause.field;
  const value = clause.field === 'search' && clause.value === '*' ? 'any search' : clause.value;
  return `${clause.negate ? 'Not ' : ''}${name}: ${value}`;
}

export function appendClause(query: string | null | undefined, field: QueryField, value?: string | null) {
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

export function mergeQuery(current: string, typed: string) {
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

export function removeClause(query: string, index: number) {
  const parsed = parseQuery(query);
  parsed.clauses.splice(index, 1);
  return serializeQuery(parsed);
}

function extensionOf(item: Partial<HistoryRow>) {
  const name = String(item.fileName || item.filePath || '').split(/[/\\]/).pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function fieldValue(item: Partial<HistoryRow>, field: string) {
  if (field === 'ext') return extensionOf(item);
  if (field === 'title') return `${item.title || ''} ${item.fileName || ''}`.trim();
  if (field === 'host' || field === 'domain') return item.domain || '';
  if (field === 'apex') return item.apexDomain || '';
  if (field === 'type') return item.eventType || '';
  if (field === 'referrer') return item.referrer || item.additionalFields?.referrer || '';
  if (field === 'url') return item.url || '';
  if (field === 'search') return searchTermOf(item);
  if (field === 'param') return paramsTextOf(item);
  return '';
}

function matchesValue(
  haystack: unknown,
  needle: unknown,
  { regex = false, exact = false, prefix = false }: MatchOptions = {},
) {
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
export function itemMatchesQuery(item: Partial<HistoryRow>, query: string | ParsedQuery) {
  const parsed = typeof query === 'string' ? parseQuery(query) : query;
  if (parsed.text && !itemMatchesSearch(item, parsed.text, { regex: true })) return false;
  for (const clause of parsed.clauses) {
    const exact = clause.field === 'ext' || clause.field === 'type';
    const prefix = clause.field === 'host' || clause.field === 'domain' || clause.field === 'apex';
    const value = fieldValue(item, clause.field);
    const matched =
      clause.field === 'search' && clause.value === '*'
        ? Boolean(value)
        : matchesValue(value, clause.value, { regex: false, exact, prefix });
    if (clause.negate ? matched : !matched) return false;
  }
  return true;
}

export function queryNeedles(query: string | ParsedQuery) {
  const parsed = typeof query === 'string' ? parseQuery(query) : query;
  const needles: string[] = [];
  if (parsed.text) needles.push(parsed.text);
  for (const clause of parsed.clauses) {
    if (!clause.negate && clause.value && clause.field !== 'type' && clause.field !== 'ext' && clause.value !== '*') {
      needles.push(clause.value);
    }
  }
  return needles;
}

// True while the view is only searches (the Search type, or a search: clause), so rows can lead with the words searched for.
export function showsSearches(query?: string | null, types: string[] = []) {
  if (types.length === 1 && types[0] === 'Search') return true;
  return parseQuery(query).clauses.some((clause) => clause.field === 'search' && !clause.negate);
}
