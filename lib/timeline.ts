import type { HistoryIndex } from './history-index';
import { entryFlags, matchPositions } from './history-index-query';
import { type Criteria, rowMatches, withSpan } from './history-query';
import { calendarDayKey, formatTimestamp, utcDayKey } from './time';
import type { LooseRow, TimeZoneMode } from './types';

export interface Timeline {
  start: number;
  end: number;
  bucketMs: number;
  counts: number[];
  total: number;
}

export interface TimelineWindow {
  start: number;
  end: number;
}

interface SummaryBounds {
  earliest?: number | null;
  latest?: number | null;
}

export const TIMELINE_BUCKETS = 60;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const BUCKET_STEPS = [
  MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  10 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
  14 * DAY,
  30 * DAY,
];

export function chooseBucketMs(spanMs: number) {
  const wanted = Math.max(spanMs, 0) / TIMELINE_BUCKETS;
  return BUCKET_STEPS.find((step) => step >= wanted) ?? BUCKET_STEPS[BUCKET_STEPS.length - 1];
}

export function emptyTimeline(): Timeline {
  return { start: 0, end: 0, bucketMs: MINUTE, counts: [], total: 0 };
}

export function timelineBounds(criteria: Criteria, summary?: SummaryBounds | null) {
  if (summary?.earliest == null || summary?.latest == null) return null;
  const active = withSpan(criteria, summary.latest);
  const start = active.start == null ? summary.earliest : Math.max(active.start, summary.earliest);
  const end = active.end == null ? summary.latest : Math.min(active.end, summary.latest);
  return end < start ? null : { start, end };
}

function timelineGrid(criteria: Criteria, summary: SummaryBounds) {
  const bounds = timelineBounds(criteria, summary);
  if (!bounds) return null;
  const bucketMs = chooseBucketMs(bounds.end - bounds.start);
  const start = Math.floor(bounds.start / bucketMs) * bucketMs;
  const length = Math.floor((bounds.end - start) / bucketMs) + 1;
  return { bounds, bucketMs, start, length, active: withSpan(criteria, summary.latest as number) };
}

export function buildTimeline(rows: LooseRow[], criteria: Criteria, summary: SummaryBounds): Timeline {
  const grid = timelineGrid(criteria, summary);
  if (!grid) return emptyTimeline();
  const { bounds, bucketMs, start, length } = grid;
  const counts = new Array(length).fill(0);
  const active: Criteria = { ...grid.active, parsed: undefined };
  let total = 0;
  for (const row of rows) {
    if (typeof row.visitTime !== 'number' || !rowMatches(row, active)) continue;
    const index = Math.floor((row.visitTime - start) / bucketMs);
    if (index < 0 || index >= length) continue;
    counts[index] += 1;
    total += 1;
  }
  return { start, end: bounds.end, bucketMs, counts, total };
}

export function buildIndexTimeline(index: HistoryIndex, criteria: Criteria, summary: SummaryBounds): Timeline {
  const grid = timelineGrid(criteria, summary);
  if (!grid) return emptyTimeline();
  const { bounds, bucketMs, start, length } = grid;
  const active = { ...grid.active, start: bounds.start, end: bounds.end };
  const positions = matchPositions(index, active, entryFlags(index, active));
  const counts = new Array(length).fill(0);
  const times = index.columns.visitTime;
  for (let i = 0; i < positions.length; i += 1) {
    counts[Math.floor((times[positions[i]] - start) / bucketMs)] += 1;
  }
  return { start, end: bounds.end, bucketMs, counts, total: positions.length };
}

export function bucketRange(timeline: Pick<Timeline, 'start' | 'bucketMs' | 'counts'>, from: number, to: number) {
  const first = Math.max(0, Math.min(from, to));
  const last = Math.min(timeline.counts.length - 1, Math.max(from, to));
  return {
    start: timeline.start + first * timeline.bucketMs,
    end: timeline.start + (last + 1) * timeline.bucketMs - 1,
  };
}

export function formatMoment(timestamp: number, zone: TimeZoneMode) {
  const full = formatTimestamp(timestamp, zone);
  const label = full.slice(20);
  const time = full.slice(11, 16);
  return `${full.slice(0, 10)} ${time} ${label}`.trim();
}

export function formatWindow(start: number, end: number, zone: TimeZoneMode) {
  const from = formatMoment(start, zone);
  const to = formatMoment(end, zone);
  const [fromDay, fromTime, ...zoneLabel] = from.split(' ');
  const [toDay, toTime] = to.split(' ');
  const label = zoneLabel.join(' ');
  if (fromDay === toDay) return `${fromDay} ${fromTime} – ${toTime} ${label}`;
  return `${fromDay} ${fromTime} – ${toDay} ${toTime} ${label}`;
}

export function bucketLabel(timeline: Pick<Timeline, 'start' | 'bucketMs'>, index: number, zone: TimeZoneMode) {
  const start = timeline.start + index * timeline.bucketMs;
  if (timeline.bucketMs >= DAY) return formatTimestamp(start, zone).slice(0, 10);
  return formatWindow(start, start + timeline.bucketMs - 1, zone);
}

export function zoneDayKey(timestamp: number, zone: TimeZoneMode) {
  return zone === 'local' ? calendarDayKey(new Date(timestamp)) : utcDayKey(timestamp);
}

export function parseWindow(raw?: string | null): TimelineWindow | null {
  const match = /^(\d+)-(\d+)$/.exec(raw || '');
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  return end >= start ? { start, end } : null;
}

export function serializeWindow(window?: TimelineWindow | null) {
  return window ? `${window.start}-${window.end}` : '';
}
