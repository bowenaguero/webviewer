import { DEFAULT_RANGE_FILTERS, type RangeFilters, type RangeValue } from '../config/filters';
import { parseMark } from './annotations';
import { parseTimeFlagParam } from './time-sanity';
import { parseProfileParam } from './profiles';
import { parseSourceParam } from './visit-source';
import { type TimelineWindow, parseWindow, serializeWindow } from './timeline';

export interface ViewState {
  q: string;
  sort: 'asc' | 'desc';
  seen: number | null;
  ioc: boolean;
  mark: string;
  odd: string;
  src: string;
  prof: string;
  page: number;
  per: number;
  types: string[];
  from: string | null;
  to: string | null;
  span: string | null;
  win: TimelineWindow | null;
  ranges: RangeFilters;
}

const PAGE_SIZES = new Set([15, 25, 50, 100]);
const SPANS = new Set(['24h', '7d', '30d', 'custom']);

function emptyRanges() {
  return Object.fromEntries(
    Object.keys(DEFAULT_RANGE_FILTERS).map((key) => [key, { min: null, max: null }]),
  ) as RangeFilters;
}

function parseSeen(params: URLSearchParams) {
  const raw = params.get('seen');
  if (raw != null && raw !== '') {
    const number = Number(raw);
    return Number.isInteger(number) && number >= 1 ? number : null;
  }
  return params.get('once') === '1' ? 1 : null;
}

function numberOrNull(value: unknown) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
}

function parseDays(params: URLSearchParams) {
  const first = parseDay(params.get('from'));
  const second = parseDay(params.get('to'));
  return first && second && first > second ? { from: second, to: first } : { from: first, to: second };
}

function parseRanges(raw?: string | null) {
  const ranges = emptyRanges();
  if (!raw) return ranges;
  try {
    const parsed = JSON.parse(raw);
    for (const key of Object.keys(ranges) as (keyof RangeFilters)[]) {
      const value = parsed?.[key] as Partial<RangeValue> | undefined;
      if (!value || typeof value !== 'object') continue;
      ranges[key] = { min: numberOrNull(value.min), max: numberOrNull(value.max) };
    }
  } catch {
    return ranges;
  }
  return ranges;
}

export function parseViewState(params: URLSearchParams): ViewState {
  const per = Number(params.get('per'));
  const page = Number(params.get('page'));
  const sort = params.get('sort');
  const { from, to } = parseDays(params);
  const span = params.get('span') as string;
  return {
    q: params.get('q') || '',
    sort: sort === 'asc' ? 'asc' : 'desc',
    seen: parseSeen(params),
    ioc: params.get('ioc') === '1',
    mark: parseMark(params.get('mark')),
    odd: parseTimeFlagParam(params.get('odd')),
    src: parseSourceParam(params.get('src')),
    prof: parseProfileParam(params.get('prof')),
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    per: PAGE_SIZES.has(per) ? per : 15,
    types: (params.get('types') || '').split(',').map((type) => type.trim()).filter(Boolean),
    from,
    to,
    span: SPANS.has(span) ? span : from || to ? 'custom' : null,
    win: parseWindow(params.get('win')),
    ranges: parseRanges(params.get('rf')),
  };
}

type LooseViewState = Partial<Omit<ViewState, 'sort'>> & { sort?: string };

export function serializeViewState(state: LooseViewState) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.sort && state.sort !== 'desc') params.set('sort', state.sort);
  if (state.seen != null) params.set('seen', String(state.seen));
  if (state.ioc) params.set('ioc', '1');
  if (state.mark) params.set('mark', state.mark);
  if (state.odd) params.set('odd', state.odd);
  if (state.src) params.set('src', state.src);
  if (state.prof) params.set('prof', state.prof);
  if (state.page && state.page > 1) params.set('page', String(state.page));
  if (state.per && state.per !== 15) params.set('per', String(state.per));
  if (state.types?.length) params.set('types', state.types.join(','));
  if (state.from) params.set('from', state.from);
  if (state.to) params.set('to', state.to);
  if (state.span) params.set('span', state.span);
  if (state.win) params.set('win', serializeWindow(state.win));
  const activeRanges = Object.fromEntries(
    Object.entries(state.ranges || {}).filter(([, range]) => range?.min != null || range?.max != null),
  );
  if (Object.keys(activeRanges).length) params.set('rf', JSON.stringify(activeRanges));
  return params;
}

export function viewStatesEqual(left: LooseViewState, right: LooseViewState) {
  return serializeViewState(left).toString() === serializeViewState(right).toString();
}
