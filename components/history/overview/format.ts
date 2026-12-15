import type { TimeZoneMode } from '@/lib/types';

function formatter(zone: TimeZoneMode, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone === 'utc' ? 'UTC' : undefined });
}

// "Jan 14, 2026"
export function shortDate(time: number, zone: TimeZoneMode) {
  return formatter(zone, { month: 'short', day: 'numeric', year: 'numeric' }).format(time);
}

// "Jan 14, 2:05 PM"
export function shortMoment(time: number, zone: TimeZoneMode) {
  if (!(time > 0)) return 'No time recorded';
  return formatter(zone, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(time);
}

// "Tue, Jan 14, 2026" from a calendar day key (2026-01-14), which has no time zone of its own.
export function dayLabel(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, day),
  );
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}
