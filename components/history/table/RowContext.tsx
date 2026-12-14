'use client';

import { useHistoryFilters } from '../context/HistoryContext';
import Segmented from '../toolbar/Segmented';
import { Disclosure } from './DetailParts';
import PathSteps from './PathSteps';
import TypeBadge from './TypeBadge';
import { useAroundTime, useDownloadOrigin, useVisitPath } from '@/hooks';
import { CELL_CHARS, clip } from '@/lib/clip';
import {
  DEFAULT_PIVOT_MINUTES,
  PIVOT_WINDOW_MINUTES,
} from '@/lib/constants/browser';
import { formatTimestamp } from '@/lib/time';
import { type HistoryRow, isVisitLike } from '@/lib/types';
import { GeistMono } from 'geist/font/mono';
import { useState } from 'react';

const MAX_AROUND_ROWS = 40;

function AroundList({ item, minutes }: { item: HistoryRow; minutes: number }) {
  const { timeZone } = useHistoryFilters();
  const { loading, value } = useAroundTime(item.visitTime, minutes);
  const rows = value || [];
  const shown = rows.slice(0, MAX_AROUND_ROWS);

  if (!value)
    return <p className="text-xs text-gray-400">Loading nearby history…</p>;
  if (!rows.length)
    return (
      <p className="text-xs text-gray-400">Nothing else in this window.</p>
    );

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
              <span
                className={`shrink-0 text-xs tabular-nums text-gray-400 ${GeistMono.className}`}
              >
                {formatTimestamp(row.visitTime, timeZone).slice(11)}
              </span>
              <TypeBadge eventType={row.eventType} />
              {row.transition && (
                <span className="text-xs text-gray-400">{row.transition}</span>
              )}
              <span
                className={`min-w-0 basis-full break-all text-xs text-gray-100 sm:flex-1 sm:basis-0 ${GeistMono.className}`}
              >
                {clip(row.fileName || row.url, CELL_CHARS)}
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

function Heading({ children }: { children: string }) {
  return <h3 className="mb-4 text-base font-medium text-gray-50">{children}</h3>;
}

// The referrer is not always a visit in this file. Say so, and still show it.
function LooseReferrer({ referrer }: { referrer: string }) {
  return (
    <div className="border-l border-white/10 pl-3">
      <p className="text-xs text-gray-400">Referrer, not found in this file</p>
      <p
        className={`mt-1 break-all text-sm text-gray-100 ${GeistMono.className}`}
      >
        {clip(referrer, CELL_CHARS)}
      </p>
    </div>
  );
}

function PathPanel({
  rows,
  referrer,
  loading,
  noun,
}: {
  rows: HistoryRow[];
  referrer: string;
  loading: boolean;
  noun: string;
}) {
  const { timeZone } = useHistoryFilters();
  return (
    <section aria-label="How we got here" className="min-w-0">
      <Heading>How we got here</Heading>
      {loading && <p className="text-xs text-gray-400">Tracing the path…</p>}
      {!loading && rows.length > 1 && (
        <PathSteps
          rows={rows}
          timeZone={timeZone}
          label={`Path to this ${noun}`}
          currentLabel={noun === 'visit' ? 'This page' : ''}
        />
      )}
      {!loading && rows.length <= 1 && referrer && (
        <LooseReferrer referrer={referrer} />
      )}
      {!loading && rows.length <= 1 && !referrer && (
        <p className="text-xs text-gray-400">
          The browser did not record a referrer for this {noun}.
        </p>
      )}
    </section>
  );
}

function Nearby({ item }: { item: HistoryRow }) {
  const [minutes, setMinutes] = useState<number>(DEFAULT_PIVOT_MINUTES);
  const options = PIVOT_WINDOW_MINUTES.map((size) => ({
    id: size,
    label: `±${size} min`,
  }));

  return (
    <Disclosure
      title="Nearby history"
      hint="What else happened around this download"
    >
      <div className="mb-3 md:max-w-xs">
        <Segmented<number>
          label="Time window around this download"
          value={minutes}
          onChange={setMinutes}
          options={options}
          size="responsive"
        />
      </div>
      <AroundList item={item} minutes={minutes} />
    </Disclosure>
  );
}

function DownloadPath({ item }: { item: HistoryRow }) {
  const { loading, value } = useDownloadOrigin(item);
  const path = value?.path || [];
  return (
    <PathPanel
      rows={[...path, { ...item, transition: 'Download' }]}
      referrer={item.referrer || ''}
      loading={loading}
      noun="download"
    />
  );
}

function VisitPath({ item }: { item: HistoryRow }) {
  const { value, loading } = useVisitPath(item);
  return (
    <PathPanel
      rows={value || []}
      referrer={item.referrer || ''}
      loading={loading && !value}
      noun="visit"
    />
  );
}

export function RowNearby({ item }: { item: HistoryRow }) {
  return item.eventType === 'Download' ? <Nearby item={item} /> : null;
}

export default function RowContext({ item }: { item: HistoryRow }) {
  if (item.eventType === 'Download') return <DownloadPath item={item} />;
  if (isVisitLike(item.eventType)) return <VisitPath item={item} />;
  return null;
}
