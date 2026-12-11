import { rowMatches, withSpan } from './history-query';
import { entryFlags, matchPositions } from './history-index-query';
import { formatTimestamp, utcDayKey, calendarDayKey } from './time';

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

export function chooseBucketMs(spanMs) {
  const wanted = Math.max(spanMs, 0) / TIMELINE_BUCKETS;
  return BUCKET_STEPS.find((step) => step >= wanted) ?? BUCKET_STEPS[BUCKET_STEPS.length - 1];
}

export function emptyTimeline() {
  return { start: 0, end: 0, bucketMs: MINUTE, counts: [], total: 0 };
}

export function timelineBounds(criteria, summary) {
  if (summary?.earliest == null || summary?.latest == null) return null;
  const active = withSpan(criteria, summary.latest);
  const start = active.start == null ? summary.earliest : Math.max(active.start, summary.earliest);
  const end = active.end == null ? summary.latest : Math.min(active.end, summary.latest);
  return end < start ? null : { start, end };
}

function timelineGrid(criteria, summary) {
  const bounds = timelineBounds(criteria, summary);
  if (!bounds) return null;
  const bucketMs = chooseBucketMs(bounds.end - bounds.start);
  const start = Math.floor(bounds.start / bucketMs) * bucketMs;
  const length = Math.floor((bounds.end - start) / bucketMs) + 1;
  return { bounds, bucketMs, start, length, active: withSpan(criteria, summary.latest) };
}

export function buildTimeline(rows, criteria, summary) {
  const grid = timelineGrid(criteria, summary);
  if (!grid) return emptyTimeline();
  const { bounds, bucketMs, start, length } = grid;
  const counts = new Array(length).fill(0);
  const active = { ...grid.active, parsed: null };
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

export function buildIndexTimeline(index, criteria, summary) {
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

export function bucketRange(timeline, from, to) {
  const first = Math.max(0, Math.min(from, to));
  const last = Math.min(timeline.counts.length - 1, Math.max(from, to));
  return {
    start: timeline.start + first * timeline.bucketMs,
    end: timeline.start + (last + 1) * timeline.bucketMs - 1,
  };
}

export function busiestBucket(timeline) {
  let best = -1;
  timeline.counts.forEach((count, index) => {
    if (count > 0 && (best < 0 || count > timeline.counts[best])) best = index;
  });
  return best < 0 ? null : { index: best, count: timeline.counts[best] };
}

// Only gaps with activity on both sides count. Empty space before the first
// event or after the last one is the edge of the file, not a pause.
export function longestGap(timeline) {
  let best = null;
  let runStart = null;
  timeline.counts.forEach((count, index) => {
    if (count === 0) return;
    const length = runStart == null ? 0 : index - runStart;
    if (length > 0 && (!best || length > best.length)) best = { index: runStart, length };
    runStart = index + 1;
  });
  return best;
}

export function formatSpan(ms) {
  const minutes = Math.round(ms / MINUTE);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (minutes < 2 * 60 * 24 && minutes % 60 === 0) return `${hours} h`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  const days = Math.round(minutes / (60 * 24));
  return `${days} d`;
}

export function formatMoment(timestamp, zone) {
  const full = formatTimestamp(timestamp, zone);
  const label = full.slice(20);
  const time = full.slice(11, 16);
  return `${full.slice(0, 10)} ${time} ${label}`.trim();
}

export function formatWindow(start, end, zone) {
  const from = formatMoment(start, zone);
  const to = formatMoment(end, zone);
  const [fromDay, fromTime, ...zoneLabel] = from.split(' ');
  const [toDay, toTime] = to.split(' ');
  const label = zoneLabel.join(' ');
  if (fromDay === toDay) return `${fromDay} ${fromTime} – ${toTime} ${label}`;
  return `${fromDay} ${fromTime} – ${toDay} ${toTime} ${label}`;
}

export function bucketLabel(timeline, index, zone) {
  const start = timeline.start + index * timeline.bucketMs;
  if (timeline.bucketMs >= DAY) return formatTimestamp(start, zone).slice(0, 10);
  return formatWindow(start, start + timeline.bucketMs - 1, zone);
}

export function zoneDayKey(timestamp, zone) {
  return zone === 'local' ? calendarDayKey(new Date(timestamp)) : utcDayKey(timestamp);
}

export function parseWindow(raw) {
  const match = /^(\d+)-(\d+)$/.exec(raw || '');
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  return end >= start ? { start, end } : null;
}

export function serializeWindow(window) {
  return window ? `${window.start}-${window.end}` : '';
}
