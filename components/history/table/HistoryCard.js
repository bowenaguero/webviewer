'use client';

import { memo, useRef } from 'react';
import { GeistMono } from 'geist/font/mono';
import ActionsMenu from './ActionsMenu';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import TypeBadge from './TypeBadge';
import { useHistoryFilters } from '../context/HistoryContext';
import { useDensity } from '../useDensity';
import { formatTimestamp } from '@/lib/time';

const HistoryCard = memo(function HistoryCard({ item }) {
  const { search, regex, timeZone } = useHistoryFilters();
  const { density } = useDensity();
  const dialogRef = useRef(null);
  const when = formatTimestamp(item.visitTime, timeZone);
  const title = item.fileName || item.title || 'Untitled';

  return (
    <article
      data-history-row
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          dialogRef.current?.show();
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          moveHistoryRow(event.currentTarget, 1);
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          moveHistoryRow(event.currentTarget, -1);
        }
      }}
      className={`rounded-lg border border-white/8 bg-gray-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-400 ${
        density === 'comfortable' ? 'space-y-3 p-4' : 'space-y-2 p-3'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge eventType={item.eventType} />
            <span className={`text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>{when}</span>
          </div>
          <p className="truncate text-sm text-gray-100">{title}</p>
        </div>
        <ActionsMenu event={item} />
      </div>
      <HighlightedText
        text={item.url}
        query={search}
        regex={regex}
        className={`block truncate text-xs text-gray-300 ${GeistMono.className}`}
      />
      <button
        type="button"
        className="h-11 text-sm text-gray-300 hover:text-gray-100"
        onClick={() => dialogRef.current?.show()}
      >
        Details
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Row detail"
        className="sheet-in fixed inset-x-0 bottom-0 top-auto z-50 m-0 hidden h-auto max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-white/10 bg-gray-950 p-4 text-gray-100 open:block"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between">
          <p className="truncate text-sm text-gray-200">{title}</p>
          <button
            type="button"
            className="h-11 px-2 text-sm text-gray-400"
            onClick={() => dialogRef.current?.close()}
          >
            Close
          </button>
        </div>
        <RowDetail item={item} />
      </dialog>
    </article>
  );
});

export default HistoryCard;
