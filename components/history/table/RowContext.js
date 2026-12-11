'use client';

import { useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import { useAroundTime, useDownloadOrigin, useVisitPath } from '@/hooks';
import { DEFAULT_PIVOT_MINUTES, PIVOT_WINDOW_MINUTES } from '@/lib/constants/browser';
import { fileKind } from '@/lib/file-types';
import { formatTimestamp } from '@/lib/time';
import Segmented from '../toolbar/Segmented';
import { useHistoryFilters } from '../context/HistoryContext';
import PathSteps from './PathSteps';
import TypeBadge from './TypeBadge';

const MAX_AROUND_ROWS = 40;

function Section({ title, children }) {
  return (
    <section aria-label={title} className="border-b border-white/5 py-3">
      <h3 className="mb-2 text-xs font-medium text-gray-400">{title}</h3>
      {children}
    </section>
  );
}

function FileKind({ ext }) {
  const kind = fileKind(ext);
  if (!kind) return null;
  const tone = kind.runs ? 'border-amber-300/50 text-amber-100' : 'border-white/20 text-gray-100';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs ${tone}`}>
      {kind.label}
      <span className={`text-gray-400 ${GeistMono.className}`}>.{ext}</span>
    </span>
  );
}

function AroundList({ item, minutes }) {
  const { timeZone } = useHistoryFilters();
  const { loading, value } = useAroundTime(item.visitTime, minutes);
  const rows = value || [];
  const shown = rows.slice(0, MAX_AROUND_ROWS);

  if (loading) return <p className="text-xs text-gray-400">Loading history around this download…</p>;
  if (!rows.length) return <p className="text-xs text-gray-400">No other history in this window.</p>;

  return (
    <>
      <ul aria-label={`History within ${minutes} minutes`} className="divide-y divide-white/5">
        {shown.map((row) => {
          const self = row.id === item.id;
          return (
            <li
              key={row.id}
              aria-current={self ? 'true' : undefined}
              className={`flex flex-col items-start gap-1 py-1.5 sm:flex-row sm:items-center sm:gap-3 ${self ? 'bg-white/[0.06] px-2' : ''}`}
            >
              <span className={`shrink-0 text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>
                {formatTimestamp(row.visitTime, timeZone).slice(11)}
              </span>
              <TypeBadge eventType={row.eventType} />
              <span className={`min-w-0 break-all text-xs text-gray-100 ${GeistMono.className}`}>
                {row.fileName || row.url}
              </span>
              {row.transition && <span className="text-xs text-gray-400">{row.transition}</span>}
            </li>
          );
        })}
      </ul>
      {rows.length > shown.length && (
        <p className="mt-2 text-xs text-gray-400">
          {`${(rows.length - shown.length).toLocaleString()} more in this window`}
        </p>
      )}
    </>
  );
}

function DownloadPivot({ item }) {
  const { timeZone } = useHistoryFilters();
  const [minutes, setMinutes] = useState(DEFAULT_PIVOT_MINUTES);
  const { loading, value } = useDownloadOrigin(item);
  const path = value?.path || [];
  const options = PIVOT_WINDOW_MINUTES.map((size) => ({ id: size, label: `±${size} min` }));

  return (
    <>
      <Section title="File type">
        <FileKind ext={item.ext} />
      </Section>
      <Section title="How you got here">
        {loading && <p className="text-xs text-gray-400">Tracing referrer…</p>}
        {!loading && path.length > 0 && <PathSteps rows={path} timeZone={timeZone} label="Path to download" />}
        {!loading && !path.length && (
          <p className={`break-all text-xs text-gray-400 ${GeistMono.className}`}>
            {value?.referrer
              ? `No matching visit found. Referrer: ${value.referrer}`
              : 'No referrer was recorded for this download.'}
          </p>
        )}
      </Section>
      <Section title="History around this download">
        <div className="mb-3 max-w-xs">
          <Segmented label="Time window" value={minutes} onChange={setMinutes} options={options} />
        </div>
        <AroundList item={item} minutes={minutes} />
      </Section>
    </>
  );
}

function VisitPath({ item }) {
  const { timeZone } = useHistoryFilters();
  const { value } = useVisitPath(item);
  if (!value || value.length < 2) return null;

  return (
    <Section title="Path to this page">
      <PathSteps rows={value} timeZone={timeZone} label="Path to this page" />
    </Section>
  );
}

export default function RowContext({ item }) {
  if (item.eventType === 'Download') return <DownloadPivot item={item} />;
  if (item.eventType === 'Visit') return <VisitPath item={item} />;
  return null;
}
