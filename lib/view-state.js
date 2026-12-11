import { DEFAULT_RANGE_FILTERS } from '../config/filters';
import { parseWindow, serializeWindow } from './timeline';

const PAGE_SIZES = new Set([15, 25, 50, 100]);
const SORTS = new Set(['asc', 'desc']);
const SPANS = new Set(['24h', '7d', '30d', 'custom']);

function emptyRanges() {
  return Object.fromEntries(
    Object.keys(DEFAULT_RANGE_FILTERS).map((key) => [key, { min: null, max: null }]),
  );
}

function parseSeen(params) {
  const raw = params.get('seen');
  if (raw != null && raw !== '') {
    const number = Number(raw);
    return Number.isInteger(number) && number >= 1 ? number : null;
  }
  return params.get('once') === '1' ? 1 : null;
}

function numberOrNull(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseRanges(raw) {
  const ranges = emptyRanges();
  if (!raw) return ranges;
  try {
    const parsed = JSON.parse(raw);
    for (const key of Object.keys(ranges)) {
      const value = parsed?.[key];
      if (!value || typeof value !== 'object') continue;
      ranges[key] = { min: numberOrNull(value.min), max: numberOrNull(value.max) };
    }
  } catch {
    return ranges;
  }
  return ranges;
}

export function parseViewState(params) {
  const per = Number(params.get('per'));
  const page = Number(params.get('page'));
  const sort = params.get('sort');
  return {
    q: params.get('q') || '',
    sort: SORTS.has(sort) ? sort : 'desc',
    seen: parseSeen(params),
    ioc: params.get('ioc') === '1',
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    per: PAGE_SIZES.has(per) ? per : 15,
    types: (params.get('types') || '').split(',').map((type) => type.trim()).filter(Boolean),
    from: params.get('from') || null,
    to: params.get('to') || null,
    span: SPANS.has(params.get('span')) ? params.get('span') : null,
    win: parseWindow(params.get('win')),
    ranges: parseRanges(params.get('rf')),
  };
}

export function serializeViewState(state) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.sort && state.sort !== 'desc') params.set('sort', state.sort);
  if (state.seen != null) params.set('seen', String(state.seen));
  if (state.ioc) params.set('ioc', '1');
  if (state.page > 1) params.set('page', String(state.page));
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

export function viewStatesEqual(left, right) {
  return serializeViewState(left).toString() === serializeViewState(right).toString();
}
