'use client';

import { memo, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import EventIcon from '../../event/EventIcon';
import ActionsMenu from './ActionsMenu';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import { useHistoryFilters } from '../context/HistoryContext';
import { useDensity } from '../useDensity';
import { capitalizeFirstLetter } from '@/lib/helpers';
import { formatTimestamp } from '@/lib/time';

const HistoryCard = memo(function HistoryCard({ item }) {
  const { search, regex, timeZone } = useHistoryFilters();
  const { density } = useDensity();
  const [open, setOpen] = useState(false);
  const when = formatTimestamp(item.visitTime, timeZone);
  const title = item.fileName || item.title || 'Untitled';

  return (
    <article
      data-history-row
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setOpen((value) => !value);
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
      className={`rounded-lg border border-gray-800 bg-gray-950 focus-visible:border-gray-600 ${
        density === 'comfortable' ? 'space-y-3 p-4' : 'space-y-2 p-3'
      } ${GeistMono.className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <EventIcon size="sm" eventType={item.eventType} />
            <span className="text-xs text-gray-400">{capitalizeFirstLetter(item.eventType)}</span>
            <span className="text-xs text-gray-500 tabular-nums">{when}</span>
          </div>
          <HighlightedText
            text={title}
            query={search}
            regex={regex}
            className="mt-1 block truncate text-sm text-gray-200"
          />
        </div>
        <ActionsMenu event={item} />
      </div>
      <HighlightedText
        text={item.url}
        query={search}
        regex={regex}
        className="block truncate text-xs text-gray-400"
      />
      <button
        type="button"
        className="text-xs text-gray-500 hover:text-gray-200"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Hide details' : 'Details'}
      </button>
      {open && <RowDetail item={item} />}
    </article>
  );
});

export default HistoryCard;
