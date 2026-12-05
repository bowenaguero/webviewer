import { DEFAULT_RANGE_FILTERS } from '../config/filters';

const PAGE_SIZES = new Set([15, 25, 50, 100]);
const SORTS = new Set(['asc', 'desc', 'rare']);

function emptyRanges() {
  return Object.fromEntries(
    Object.keys(DEFAULT_RANGE_FILTERS).map((key) => [key, { min: null, max: null }]),
  );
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
    regex: params.get('rx') === '1',
    sort: SORTS.has(sort) ? sort : 'desc',
    once: params.get('once') === '1',
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    per: PAGE_SIZES.has(per) ? per : 15,
    types: (params.get('types') || '').split(',').map((type) => type.trim()).filter(Boolean),
    from: params.get('from') || null,
    to: params.get('to') || null,
    ranges: parseRanges(params.get('rf')),
  };
}

export function serializeViewState(state) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.regex) params.set('rx', '1');
  if (state.sort && state.sort !== 'desc') params.set('sort', state.sort);
  if (state.once) params.set('once', '1');
  if (state.page > 1) params.set('page', String(state.page));
  if (state.per && state.per !== 15) params.set('per', String(state.per));
  if (state.types?.length) params.set('types', state.types.join(','));
  if (state.from) params.set('from', state.from);
  if (state.to) params.set('to', state.to);
  const activeRanges = Object.fromEntries(
    Object.entries(state.ranges || {}).filter(([, range]) => range?.min != null || range?.max != null),
  );
  if (Object.keys(activeRanges).length) params.set('rf', JSON.stringify(activeRanges));
  return params;
}

export function viewStatesEqual(left, right) {
  return serializeViewState(left).toString() === serializeViewState(right).toString();
}
