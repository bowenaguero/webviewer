import type { TimeZoneMode } from './types';

export type SpanPreset = '24h' | '7d' | '30d';

export interface TimeBounds {
  start: number | null;
  end: number | null;
}

export interface DayRange {
  from: string | null;
  to: string | null;
}

type DateInput = Date | number | string;

// Storage key keeps the old prefix so existing preferences survive the rename.
export const TIME_ZONE_STORAGE_KEY = 'webviewer.timeZone';

const pad = (value: number) => String(value).padStart(2, '0');

export function readStoredTimeZone(): TimeZoneMode {
  if (typeof window === 'undefined') return 'utc';
  try {
    return window.localStorage.getItem(TIME_ZONE_STORAGE_KEY) === 'local' ? 'local' : 'utc';
  } catch {
    return 'utc';
  }
}

export function storeTimeZone(zone: TimeZoneMode) {
  try {
    window.localStorage.setItem(TIME_ZONE_STORAGE_KEY, zone === 'local' ? 'local' : 'utc');
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function formatTimestamp(timestamp: DateInput, zone: TimeZoneMode = 'utc'): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return String(timestamp);

  if (zone === 'local') {
    const label = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
      .formatToParts(date)
      .find((part) => part.type === 'timeZoneName')?.value || 'local';
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${label}`;
  }

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
}

export function formatGap(ms: number): string {
  const seconds = Math.round(Math.abs(ms) / 1000);
  if (seconds < 60) return `+${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `+${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `+${hours} h`;
  return `+${Math.round(hours / 24)} d`;
}

export function utcDayKey(date?: DateInput | null): string | null {
  if (!date) return null;
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

export function shiftUtcDay(dayKey: string, days: number): string | null {
  const date = new Date(`${dayKey}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return utcDayKey(date);
}

// Presets are a duration ending at the newest record, not at the current
// time. A history export is a fixed window.
const SPAN_MS: Record<string, number> = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export function spanBounds(span: string, latest: Date | number): TimeBounds {
  const width = SPAN_MS[span];
  const end = latest instanceof Date ? latest.getTime() : Number(latest);
  if (!width || !Number.isFinite(end)) return { start: null, end: null };
  return { start: end - width, end };
}

// Calendar day pairs still describe a custom range. They end on the newest
// event's UTC day, not on today.
export function presetRange(preset: string, latest?: DateInput | null): DayRange {
  if (!latest || preset === 'all') return { from: null, to: null };
  const to = utcDayKey(latest);
  if (!to) return { from: null, to: null };
  if (preset === '24h') return { from: shiftUtcDay(to, -1), to };
  if (preset === '7d') return { from: shiftUtcDay(to, -6), to };
  if (preset === '30d') return { from: shiftUtcDay(to, -29), to };
  return { from: null, to: null };
}

export function matchingPreset(
  fromKey: string | null,
  toKey: string | null,
  latest?: DateInput | null,
): SpanPreset | 'all' | null {
  if (!fromKey && !toKey) return 'all';
  for (const preset of ['24h', '7d', '30d'] as const) {
    const range = presetRange(preset, latest);
    if (range.from === fromKey && range.to === toKey) return preset;
  }
  return null;
}

export function calendarDayKey(date?: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dateFromDayKey(dayKey?: string | null): Date | null {
  if (!dayKey) return null;
  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function boundsForZoneRange(
  startDate?: DateInput | null,
  endDate?: DateInput | null,
  zone: TimeZoneMode = 'utc',
): TimeBounds {
  if (!startDate || !endDate) {
    return { start: null, end: null };
  }
  const from = calendarDayKey(startDate instanceof Date ? startDate : new Date(startDate));
  const to = calendarDayKey(endDate instanceof Date ? endDate : new Date(endDate));
  if (!from || !to) return { start: null, end: null };

  if (zone === 'utc') {
    return {
      start: Date.parse(`${from}T00:00:00.000Z`),
      end: Date.parse(`${to}T23:59:59.999Z`),
    };
  }

  const start = dateFromDayKey(from);
  const end = dateFromDayKey(to);
  if (!start || !end) return { start: null, end: null };
  end.setHours(23, 59, 59, 999);
  return { start: start.getTime(), end: end.getTime() };
}
