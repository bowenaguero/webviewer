import type { Seen } from '@/lib/session-compare';

export function count(value: number) {
  return value.toLocaleString();
}

export function percent(value: number) {
  if (value > 0 && value < 0.01) return '<1%';
  if (value < 1 && value > 0.99) return '99%';
  return `${Math.round(value * 100)}%`;
}

export function dayFormatter(zone: 'utc' | 'local') {
  return (time: number) =>
    new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: zone === 'utc' ? 'UTC' : undefined,
    }).format(time);
}

export function seenRange(seen: Seen, day: (time: number) => string) {
  if (!seen.first) return '';
  const first = day(seen.first);
  const last = day(seen.last);
  return first === last ? first : `${first} – ${last}`;
}

export function duration(ms: number) {
  const days = Math.round(ms / 86_400_000);
  if (days >= 365) {
    const years = Math.round((days / 365) * 10) / 10;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  if (days >= 1) return `${days} ${days === 1 ? 'day' : 'days'}`;
  const hours = Math.round(ms / 3_600_000);
  if (hours >= 1) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  return 'under an hour';
}
