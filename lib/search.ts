import type { HistoryRow } from './types';

export interface SearchOptions {
  regex?: boolean;
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

interface LiteralMatcher {
  test(value: string): boolean;
  exec(): null;
  lastIndex: number;
  literal: true;
}

type Matcher = RegExp | LiteralMatcher;

const SEARCH_FIELDS = [
  'url',
  'title',
  'eventType',
  'eventEntity',
  'referrer',
  'domain',
  'apexDomain',
  'fileName',
  'filePath',
] as const;

export function escapeRegExp(value: unknown) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function searchValues(item?: Partial<HistoryRow> | null) {
  const values: unknown[] = SEARCH_FIELDS.map((field) => item?.[field]);
  if (item?.additionalFields?.referrer) values.push(item.additionalFields.referrer);
  return values.filter((value) => value != null && value !== '').map(String);
}

export function compileSearch(query: string, { regex = false }: SearchOptions = {}): Matcher | null {
  if (!query) return null;
  const source = regex ? query : escapeRegExp(query);
  try {
    return new RegExp(source, 'gi');
  } catch {
    const literal = query.toLowerCase();
    return {
      test(value) {
        return String(value).toLowerCase().includes(literal);
      },
      exec() {
        return null;
      },
      lastIndex: 0,
      literal: true,
    };
  }
}

export function itemMatchesSearch(item: Partial<HistoryRow>, query: string, options?: SearchOptions) {
  const matcher = compileSearch(query, options);
  if (!matcher) return true;
  return searchValues(item).some((value) => {
    matcher.lastIndex = 0;
    return matcher.test(value);
  });
}

export function highlightParts(text: unknown, query: string, { regex = false }: SearchOptions = {}): HighlightPart[] {
  const source = String(text ?? '');
  const matcher = compileSearch(query, { regex });
  if (!matcher || 'literal' in matcher || typeof matcher.exec !== 'function') {
    if (!query) return [{ text: source, match: false }];
    const lower = source.toLowerCase();
    const needle = String(query).toLowerCase();
    const index = lower.indexOf(needle);
    if (index < 0) return [{ text: source, match: false }];
    return [
      { text: source.slice(0, index), match: false },
      { text: source.slice(index, index + needle.length), match: true },
      { text: source.slice(index + needle.length), match: false },
    ].filter((part) => part.text);
  }

  const parts: HighlightPart[] = [];
  let last = 0;
  let found = matcher.exec(source);
  let guard = 0;
  while (found && guard < 100) {
    if (found.index > last) {
      parts.push({ text: source.slice(last, found.index), match: false });
    }
    if (found[0]) parts.push({ text: found[0], match: true });
    last = found.index + found[0].length;
    if (found[0].length === 0) break;
    found = matcher.exec(source);
    guard += 1;
  }
  if (last < source.length) parts.push({ text: source.slice(last), match: false });
  return parts.length ? parts : [{ text: source, match: false }];
}
