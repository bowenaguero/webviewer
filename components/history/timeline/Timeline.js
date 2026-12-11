'use client';

import { useMemo, useRef, useState } from 'react';
import { ChartColumn, ChevronDown, ChevronUp } from 'lucide-react';
import { GeistMono } from 'geist/font/mono';
import { useTimeline } from '@/hooks';
import {
  bucketLabel,
  bucketRange,
  busiestBucket,
  formatMoment,
  formatSpan,
  formatWindow,
  longestGap,
} from '@/lib/timeline';
import { useHistoryFilters } from '../context/HistoryContext';

const CHART_HEIGHT = 'h-20 md:h-24';

function indexAt(event, element, count) {
  const rect = element.getBoundingClientRect();
  const ratio = (event.clientX - rect.left) / rect.width;
  return Math.max(0, Math.min(count - 1, Math.floor(ratio * count)));
}

function countLabel(count) {
  return `${count.toLocaleString()} ${count === 1 ? 'event' : 'events'}`;
}

function Summary({ timeline, zone }) {
  const busiest = useMemo(() => busiestBucket(timeline), [timeline]);
  const gap = useMemo(() => longestGap(timeline), [timeline]);
  if (!timeline.total) return 'No events match the current filters.';
  const parts = [`${countLabel(timeline.total)}`];
  if (busiest) {
    parts.push(`busiest ${bucketLabel(timeline, busiest.index, zone)} (${countLabel(busiest.count)})`);
  }
  if (gap) {
    parts.push(`longest quiet gap (shaded) ${formatSpan(gap.length * timeline.bucketMs)}, from ${bucketLabel(timeline, gap.index, zone).split(' – ')[0]}`);
  }
  return parts.join(' · ');
}

function Chart({ timeline, zone, onSelect }) {
  const chartRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [head, setHead] = useState(null);
  const [hover, setHover] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  const count = timeline.counts.length;
  const max = Math.max(...timeline.counts, 1);
  const gap = useMemo(() => longestGap(timeline), [timeline]);
  const selecting = anchor != null && head != null;
  const lo = selecting ? Math.min(anchor, head) : null;
  const hi = selecting ? Math.max(anchor, head) : null;
  const focusIndex = hover ?? (selecting ? head : null);

  const finish = (from, to) => {
    const { start, end } = bucketRange(timeline, from, to);
    onSelect(start, end);
    setAnchor(null);
    setHead(null);
    setDragging(false);
  };

  const describe = (from, to) => {
    const { start, end } = bucketRange(timeline, from, to);
    const total = timeline.counts.slice(Math.min(from, to), Math.max(from, to) + 1).reduce((sum, value) => sum + value, 0);
    return `${formatWindow(start, end, zone)}, ${countLabel(total)}`;
  };

  let readout;
  if (selecting) readout = describe(anchor, head);
  else if (focusIndex != null) readout = `${bucketLabel(timeline, focusIndex, zone)} · ${countLabel(timeline.counts[focusIndex])}`;
  else readout = <Summary timeline={timeline} zone={zone} />;

  const onPointerDown = (event) => {
    if (event.button != null && event.button !== 0) return;
    const index = indexAt(event, chartRef.current, count);
    chartRef.current.setPointerCapture?.(event.pointerId);
    setAnchor(index);
    setHead(index);
    setCursor(index);
    setDragging(true);
  };

  const onPointerMove = (event) => {
    const index = indexAt(event, chartRef.current, count);
    setHover(event.pointerType === 'mouse' ? index : null);
    if (dragging) setHead(index);
  };

  const onPointerUp = (event) => {
    if (!dragging) return;
    finish(anchor, indexAt(event, chartRef.current, count));
  };

  const cancel = () => {
    setAnchor(null);
    setHead(null);
    setDragging(false);
    setAnnouncement('Selection cleared');
  };

  const onKeyDown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step != null) {
      event.preventDefault();
      const next = Math.max(0, Math.min(count - 1, cursor + step));
      setCursor(next);
      if (event.shiftKey) {
        const from = anchor ?? cursor;
        setAnchor(from);
        setHead(next);
        setAnnouncement(describe(from, next));
      } else {
        setAnchor(null);
        setHead(null);
        setAnnouncement(`${bucketLabel(timeline, next, zone)}, ${countLabel(timeline.counts[next])}`);
      }
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : count - 1;
      setCursor(next);
      setAnnouncement(`${bucketLabel(timeline, next, zone)}, ${countLabel(timeline.counts[next])}`);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      finish(anchor ?? cursor, selecting ? head : cursor);
      return;
    }
    if (event.key === 'Escape' && selecting) {
      event.preventDefault();
      cancel();
    }
  };

  const inSelection = (index) => (selecting ? index >= lo && index <= hi : false);
  const inGap = (index) => gap && index >= gap.index && index < gap.index + gap.length;
  const keyboardMark = focused && !selecting ? cursor : null;

  return (
    <div className="mt-2">
      <div
        ref={chartRef}
        role="group"
        tabIndex={0}
        aria-label="Activity chart"
        aria-describedby="timeline-help"
        data-timeline-chart
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFocused(true);
          setAnnouncement(`${bucketLabel(timeline, cursor, zone)}, ${countLabel(timeline.counts[cursor])}`);
        }}
        onBlur={() => {
          setFocused(false);
          setAnnouncement('');
        }}
        className={`flex ${CHART_HEIGHT} cursor-crosshair select-none items-end gap-px rounded-md border border-white/10 bg-gray-950 px-1 pt-1 [touch-action:pan-y] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]`}
      >
        {timeline.counts.map((value, index) => {
          const selected = inSelection(index);
          const dimmed = selecting && !selected;
          const marked = keyboardMark === index;
          return (
            <div
              key={index}
              aria-hidden="true"
              className={`flex h-full min-w-0 flex-1 items-end ${inGap(index) ? 'bg-white/[0.06]' : ''} ${selected ? 'bg-white/15' : ''} ${marked ? 'outline outline-1 -outline-offset-1 outline-[#d4d4d8]/60' : ''}`}
            >
              <div
                className={`w-full rounded-t-[1px] ${value ? (dimmed ? 'bg-gray-500' : 'bg-gray-100') : 'bg-gray-500'}`}
                style={{ height: value ? `${Math.max(4, (value / max) * 100)}%` : '1px' }}
              />
            </div>
          );
        })}
      </div>
      <div className={`mt-1 flex justify-between text-xs tabular-nums text-gray-300 ${GeistMono.className}`} aria-hidden="true">
        <span>{formatMoment(timeline.start, zone)}</span>
        <span>{formatMoment(timeline.end, zone)}</span>
      </div>
      <p className="mt-2 min-h-5 text-sm leading-5 text-gray-100" data-timeline-readout>
        {readout}
      </p>
      <p id="timeline-help" className="sr-only">
        Left and right arrow keys move along the chart. Hold Shift to select a range. Press Enter to
        show only that time. Escape cancels.
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

export default function Timeline() {
  const [open, setOpen] = useState(true);
  const { timeZone, setTimeWindow } = useHistoryFilters();
  const { timeline, loading } = useTimeline(open);
  const zoneLabel = timeZone === 'local' ? 'your local time' : 'UTC';
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <section aria-labelledby="timeline-title" className="rounded-md border border-white/10 bg-[#121214] p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="timeline-title" className="flex items-center gap-2 text-sm font-medium text-gray-50">
          <ChartColumn className="size-4 text-gray-300" aria-hidden="true" />
          Activity over time
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="timeline-body"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-sm text-gray-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] md:h-8"
          >
            <Chevron className="size-4" aria-hidden="true" />
            {open ? 'Hide chart' : 'Show chart'}
          </button>
        </div>
      </div>
      <div id="timeline-body" hidden={!open}>
        <p className="mt-1 text-sm leading-5 text-gray-300">
          {timeline.counts.length > 0
            ? `Each bar counts events over ${formatSpan(timeline.bucketMs)}. Times are in ${zoneLabel}. Drag across the chart to show only that time.`
            : `Drag across the chart to show only that time. Times are in ${zoneLabel}.`}
        </p>
        <div aria-busy={loading} className={loading ? 'opacity-60' : undefined}>
          {timeline.counts.length > 0 ? (
            <Chart key={`${timeline.start}-${timeline.bucketMs}-${timeline.counts.length}`} timeline={timeline} zone={timeZone} onSelect={setTimeWindow} />
          ) : (
            <p className="mt-3 text-sm text-gray-300">
              {loading ? 'Loading the chart…' : 'No events in this range to chart.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
