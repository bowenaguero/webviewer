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
    <section className="grid grid-cols-1 gap-2 border-b border-white/5 py-3 sm:grid-cols-[7rem_1fr] sm:gap-3">
      <h3 className="text-xs font-normal text-gray-400">{title}</h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function FileKind({ ext }) {
  const kind = fileKind(ext);
  if (!kind) return null;
  const tone = kind.runs ? 'border-amber-300/50 text-amber-100' : 'border-white/20 text-gray-100';
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs ${tone}`}>
        {kind.label}
        <span className={`text-gray-400 ${GeistMono.className}`}>.{ext}</span>
      </span>
      {kind.runs && <span className="text-xs text-gray-400">Can run code when opened</span>}
    </span>
  );
}

function AroundList({ item, minutes }) {
  const { timeZone } = useHistoryFilters();
  const { loading, value } = useAroundTime(item.visitTime, minutes);
  const rows = value || [];
  const shown = rows.slice(0, MAX_AROUND_ROWS);

  if (!value) return <p className="text-xs text-gray-400">Loading nearby history…</p>;
  if (!rows.length) return <p className="text-xs text-gray-400">Nothing else in this window.</p>;

  return (
    <div aria-busy={loading}>
      <ul
        role="list"
        aria-label={`History within ${minutes} minutes of this download`}
        className="divide-y divide-white/5"
      >
        {shown.map((row) => {
          const self = row.id === item.id;
          return (
            <li
              key={row.id}
              aria-current={self ? 'true' : undefined}
              className={`flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5 sm:gap-x-3 ${self ? 'bg-white/[0.06] px-2' : ''}`}
            >
              <span className={`shrink-0 text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>
                {formatTimestamp(row.visitTime, timeZone).slice(11)}
              </span>
              <TypeBadge eventType={row.eventType} />
              {row.transition && <span className="text-xs text-gray-400">{row.transition}</span>}
              <span
                className={`min-w-0 basis-full break-all text-xs text-gray-100 sm:flex-1 sm:basis-0 ${GeistMono.className}`}
              >
                {row.fileName || row.url}
              </span>
            </li>
          );
        })}
      </ul>
      {rows.length > shown.length && (
        <p className="mt-2 text-xs text-gray-400">
          {`${(rows.length - shown.length).toLocaleString()} more in this window. Choose a shorter one to see fewer.`}
        </p>
      )}
    </div>
  );
}

function DownloadPivot({ item }) {
  const { timeZone } = useHistoryFilters();
  const [minutes, setMinutes] = useState(DEFAULT_PIVOT_MINUTES);
  const { loading, value } = useDownloadOrigin(item);
  const path = value?.path || [];
  const steps = [...path, { ...item, transition: 'Download' }];
  const options = PIVOT_WINDOW_MINUTES.map((size) => ({ id: size, label: `±${size} min` }));

  return (
    <>
      <Section title="File type">
        <FileKind ext={item.ext} />
      </Section>
      <Section title="Path to download">
        {loading && <p className="text-xs text-gray-400">Tracing the path…</p>}
        {!loading && path.length > 0 && (
          <PathSteps rows={steps} timeZone={timeZone} label="Path to this download" currentLabel="" />
        )}
        {!loading && !path.length && (
          <p className="text-xs text-gray-400">
            {value?.referrer
              ? 'None of the visits in this file match the referrer.'
              : 'The browser did not record a referrer for this download.'}
          </p>
        )}
      </Section>
      <Section title="Nearby history">
        <div className="mb-3 md:max-w-xs">
          <Segmented
            label="Time window around this download"
            value={minutes}
            onChange={setMinutes}
            options={options}
            size="responsive"
          />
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
      <PathSteps rows={value} timeZone={timeZone} label="Path to this page" currentLabel="This page" />
    </Section>
  );
}

export default function RowContext({ item }) {
  if (item.eventType === 'Download') return <DownloadPivot item={item} />;
  if (item.eventType === 'Visit') return <VisitPath item={item} />;
  return null;
}
