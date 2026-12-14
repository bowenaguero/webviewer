import type { LooseRow } from './types';

// Timestamp sanity checks. Each row gets a small bit set that the index keeps in
// one byte per row, so a multi-million row history stays cheap to scan and filter.

export const TIME_FLAG = {
  missing: 64,
  future: 1,
  early: 2,
  format: 32,
  server: 128,
  backwards: 16,
  referrer: 4,
  download: 8,
} as const;

export type TimeFlagKind = keyof typeof TIME_FLAG;

export const ALL_TIME_FLAGS = 255;

export const TIME_FLAG_KINDS = Object.keys(TIME_FLAG) as TimeFlagKind[];

export const TIME_FLAG_INFO: Record<TimeFlagKind, { label: string; detail: string }> = {
  missing: {
    label: 'No time recorded',
    detail: 'The browser saved no time for this row, so it is listed at the start.',
  },
  future: {
    label: 'Time is in the future',
    detail: 'This is dated more than a day after you opened the file. The computer clock may have been wrong, or the record was changed.',
  },
  early: {
    label: 'Older than the browser',
    detail: 'This is dated before the browser existed, so the time is wrong or was changed.',
  },
  format: {
    label: 'Time saved differently',
    detail: 'Other rows like this one save their time one way, and this row saves it another way. That can mean the row was edited.',
  },
  server: {
    label: 'Page time is after the visit',
    detail: 'The web address holds a time set by the site that is over an hour later than the visit. The computer clock may have been set back, or the visit time was changed.',
  },
  backwards: {
    label: 'Clock went backwards',
    detail: 'The browser saved this visit after one that is more than a day newer. The clock may have been reset. Synced or imported visits can do this too.',
  },
  referrer: {
    label: 'Earlier than the page that led here',
    detail: 'The page that opened this one is dated later than this row, so one of the two times is wrong.',
  },
  download: {
    label: 'Finished before it started',
    detail: 'This download is recorded as complete before it began, so one of the two times is wrong.',
  },
};

export const FUTURE_SLACK_MS = 24 * 60 * 60 * 1000;
export const BACKWARD_JUMP_MS = 24 * 60 * 60 * 1000;
export const ORDER_SLACK_MS = 1000;
export const SERVER_AHEAD_MS = 60 * 60 * 1000;

// Hindsight's Time Discrepancy Finder reads a site's own timestamp out of a Google URL
// and compares it with the local one. Only a site time that is later than the visit is
// flagged: reopening an old link puts an older time in a newer visit, which is normal.
const GOOGLE_SITE_TIME = /google\..*&n=(\d{13})(?!\d)/;
const UNSET_FORMAT = 5;

// First moment each browser could have written a history database.
const LAUNCH_MS = {
  chromium: Date.UTC(2008, 8, 2),
  firefox: Date.UTC(2007, 10, 19),
  safari: Date.UTC(2003, 0, 7),
} as const;
const FALLBACK_LAUNCH_MS = Date.UTC(1993, 0, 1);

const launchCache = new Map<string, number>();

export function browserLaunch(browser?: string) {
  const key = (browser || '').toLowerCase();
  let launch = launchCache.get(key);
  if (launch === undefined) {
    if (key.startsWith('firefox')) launch = LAUNCH_MS.firefox;
    else if (key.startsWith('safari')) launch = LAUNCH_MS.safari;
    else if (/^(chrom|edge|brave|opera|vivaldi)/.test(key)) launch = LAUNCH_MS.chromium;
    else launch = FALLBACK_LAUNCH_MS;
    launchCache.set(key, launch);
  }
  return launch;
}

export function timeFlagKinds(flags: number) {
  return TIME_FLAG_KINDS.filter((kind) => flags & TIME_FLAG[kind]);
}

export function timeFlagLabels(flags: number) {
  return timeFlagKinds(flags).map((kind) => TIME_FLAG_INFO[kind].label);
}

export function maskForKinds(kinds: readonly string[]) {
  let mask = 0;
  for (const kind of kinds) {
    if (kind === 'any') return ALL_TIME_FLAGS;
    if (kind in TIME_FLAG) mask |= TIME_FLAG[kind as TimeFlagKind];
  }
  return mask;
}

export function parseTimeFlagParam(raw?: string | null) {
  const kinds = (raw || '').split(',').map((part) => part.trim());
  if (kinds.includes('any')) return 'any';
  return TIME_FLAG_KINDS.filter((kind) => kinds.includes(kind)).join(',');
}

function parseUtc(text: unknown) {
  if (typeof text !== 'string' || !text) return NaN;
  return Date.parse(`${text.replace(' ', 'T')}Z`);
}

// Checks that need only the row itself.
export function rowTimeFlags(row: LooseRow, time: number, now: number) {
  // An extension with no install date is stored as 0 and is not a bad time.
  if (row.timeFormat === UNSET_FORMAT || (time === 0 && row.eventType !== 'Extension')) {
    return TIME_FLAG.missing;
  }
  let flags = 0;
  if (time > now + FUTURE_SLACK_MS) flags |= TIME_FLAG.future;
  if (time < browserLaunch(row.browser) && time !== 0) flags |= TIME_FLAG.early;
  if (row.eventType === 'Download') {
    const end = parseUtc(row.additionalFields?.endTime);
    // The end time is stored in whole seconds and the start keeps its fraction.
    if (Number.isFinite(end) && end < Math.floor(time / 1000) * 1000) flags |= TIME_FLAG.download;
  }
  if (row.eventType === 'Visit' && row.url && row.url.includes('&n=')) {
    const site = GOOGLE_SITE_TIME.exec(row.url);
    if (site && Number(site[1]) - time > SERVER_AHEAD_MS) flags |= TIME_FLAG.server;
  }
  return flags;
}

export interface RelatedColumns {
  time: Float64Array;
  visitId: Uint32Array;
  fromVisit: Uint32Array;
  browser: Uint8Array;
  format: Uint8Array;
  type: Uint8Array;
  flags: Uint8Array;
}

// Positions of rows that carry a visit id, ordered by that id.
function visitOrder(visitId: Uint32Array) {
  const positions: number[] = [];
  for (let i = 0; i < visitId.length; i += 1) if (visitId[i] > 0) positions.push(i);
  const order = Uint32Array.from(positions);
  let ascending = true;
  let descending = true;
  for (let i = 1; i < order.length && (ascending || descending); i += 1) {
    const step = visitId[order[i]] - visitId[order[i - 1]];
    if (step < 0) ascending = false;
    if (step > 0) descending = false;
  }
  if (ascending) return order;
  if (descending) return order.reverse();
  return order.sort((a, b) => visitId[a] - visitId[b] || a - b);
}

function firstAtOrAfter(order: Uint32Array, visitId: Uint32Array, target: number) {
  let low = 0;
  let high = order.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (visitId[order[mid]] < target) low = mid + 1;
    else high = mid;
  }
  return low;
}

function markVisitOrder({ time, visitId, fromVisit, browser, flags }: RelatedColumns, browsers: number) {
  const order = visitOrder(visitId);
  const previous = new Float64Array(browsers).fill(NaN);
  for (let at = 0; at < order.length; at += 1) {
    const row = order[at];
    const when = time[row];
    if (!(when > 0)) continue;
    // Ids only grow, so a time far behind the visit written just before it means the clock moved.
    if (previous[browser[row]] - when > BACKWARD_JUMP_MS) flags[row] |= TIME_FLAG.backwards;
    previous[browser[row]] = when;
  }

  // Visits and downloads both name the visit that led to them.
  for (let row = 0; row < fromVisit.length; row += 1) {
    const parent = fromVisit[row];
    if (!parent || !(time[row] > 0)) continue;
    for (let hit = firstAtOrAfter(order, visitId, parent); hit < order.length && visitId[order[hit]] === parent; hit += 1) {
      const other = order[hit];
      if (browser[other] === browser[row] && time[other] - time[row] > ORDER_SLACK_MS) {
        flags[row] |= TIME_FLAG.referrer;
        break;
      }
    }
  }
}

// Within one browser and event type every record normally stores time the same way.
function markFormats({ browser, type, format, flags }: RelatedColumns, browsers: number, types: number) {
  const formats = 5; // codes 1 to 4; an unset time is not counted
  const counts = new Uint32Array(browsers * types * formats);
  const slot = (row: number) => (browser[row] * types + type[row]) * formats;
  for (let i = 0; i < format.length; i += 1) if (format[i]) counts[slot(i) + format[i]] += 1;
  const dominant = new Uint8Array(browsers * types);
  for (let group = 0; group < dominant.length; group += 1) {
    let total = 0;
    let best = 0;
    for (let code = 1; code < formats; code += 1) {
      const count = counts[group * formats + code];
      total += count;
      if (count > counts[group * formats + best]) best = code;
    }
    // Without a clear majority nothing is "the odd one out".
    if (best && counts[group * formats + best] * 2 > total) dominant[group] = best;
  }
  for (let i = 0; i < format.length; i += 1) {
    const wanted = dominant[browser[i] * types + type[i]];
    if (wanted && format[i] && format[i] !== wanted) flags[i] |= TIME_FLAG.format;
  }
}

// Checks that compare one record with others. Runs once per import, before sorting.
export function markRelatedFlags(columns: RelatedColumns, browsers: number, types: number) {
  markVisitOrder(columns, browsers);
  markFormats(columns, browsers, types);
}

export interface TimeFlagSummary {
  flagged: number;
  kinds: { kind: TimeFlagKind; count: number; first: number; last: number }[];
}

// The index is sorted by time, so the first and last flagged row bound each kind.
export function summarizeTimeFlags(flags: Uint8Array, visitTime: Float64Array): TimeFlagSummary {
  const counts = new Uint32Array(TIME_FLAG_KINDS.length);
  const first = new Float64Array(TIME_FLAG_KINDS.length).fill(NaN);
  const last = new Float64Array(TIME_FLAG_KINDS.length).fill(NaN);
  let flagged = 0;
  for (let i = 0; i < flags.length; i += 1) {
    const value = flags[i];
    if (!value) continue;
    flagged += 1;
    for (let k = 0; k < TIME_FLAG_KINDS.length; k += 1) {
      if (!(value & TIME_FLAG[TIME_FLAG_KINDS[k]])) continue;
      counts[k] += 1;
      if (Number.isNaN(first[k])) first[k] = visitTime[i];
      last[k] = visitTime[i];
    }
  }
  return {
    flagged,
    kinds: TIME_FLAG_KINDS.flatMap((kind, k) =>
      counts[k] ? [{ kind, count: counts[k], first: first[k], last: last[k] }] : [],
    ),
  };
}
