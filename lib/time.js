export const TIME_ZONE_STORAGE_KEY = 'webviewer.timeZone';

const pad = (value) => String(value).padStart(2, '0');

export function readStoredTimeZone() {
  if (typeof window === 'undefined') return 'utc';
  try {
    return window.localStorage.getItem(TIME_ZONE_STORAGE_KEY) === 'local' ? 'local' : 'utc';
  } catch {
    return 'utc';
  }
}

export function storeTimeZone(zone) {
  try {
    window.localStorage.setItem(TIME_ZONE_STORAGE_KEY, zone === 'local' ? 'local' : 'utc');
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function formatTimestamp(timestamp, zone = 'utc') {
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

export function calendarDayKey(date) {
  if (!date) return null;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dateFromDayKey(dayKey) {
  if (!dayKey) return null;
  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

export function boundsForZoneRange(startDate, endDate, zone = 'utc') {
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
  end.setHours(23, 59, 59, 999);
  return { start: start.getTime(), end: end.getTime() };
}
