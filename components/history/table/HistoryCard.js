'use client';

import { memo } from 'react';
import { GeistMono } from 'geist/font/mono';
import EventIcon from '../../event/EventIcon';
import ActionsMenu from './ActionsMenu';
import HighlightedText from './HighlightedText';
import { useHistoryFilters } from '../context/HistoryContext';
import { capitalizeFirstLetter } from '@/lib/helpers';
import { formatTimestamp } from '@/lib/time';

const HistoryCard = memo(function HistoryCard({ item }) {
  const { search, regex, timeZone, showField } = useHistoryFilters();
  const when = formatTimestamp(item.visitTime, timeZone);
  const title = item.fileName || item.title || 'Untitled';

  return (
    <article className={`space-y-3 rounded-lg border border-gray-800 bg-gray-950 p-4 ${GeistMono.className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <EventIcon size="sm" eventType={item.eventType} />
            <span className="text-xs text-gray-400">{capitalizeFirstLetter(item.eventType)}</span>
          </div>
          <p className="text-xs text-gray-500 tabular-nums">{when}</p>
        </div>
        <ActionsMenu event={item} />
      </div>

      <HighlightedText
        text={title}
        query={search}
        regex={regex}
        className="block text-base text-gray-200"
      />
      <HighlightedText
        text={item.url}
        query={search}
        regex={regex}
        className="block break-all text-sm leading-5 text-gray-400"
      />

      <div className="flex flex-wrap gap-2">
        {item.domain && item.domain !== 'Unknown' && (
          <button
            type="button"
            className="rounded-sm border border-gray-800 px-2 py-1 text-xs text-gray-300"
            aria-label={`Show host ${item.domain}`}
            onClick={() => showField('host', item.domain)}
          >
            {item.domain}
          </button>
        )}
        {item.apexDomain && item.apexDomain !== item.domain && (
          <button
            type="button"
            className="rounded-sm border border-gray-800 px-2 py-1 text-xs text-gray-300"
            aria-label={`Show apex ${item.apexDomain}`}
            onClick={() => showField('apex', item.apexDomain)}
          >
            {item.apexDomain}
          </button>
        )}
        {item.referrer && (
          <button
            type="button"
            className="max-w-full truncate rounded-sm border border-gray-800 px-2 py-1 text-left text-xs text-gray-400"
            aria-label={`Show referrer ${item.referrer}`}
            onClick={() => showField('referrer', item.referrer)}
          >
            Referrer {item.referrer}
          </button>
        )}
      </div>

      {(item.domain_first_visit || item.domain_last_visit) && (
        <p className="text-xs text-gray-500 tabular-nums">
          {item.domain_first_visit ? `First ${formatTimestamp(item.domain_first_visit, timeZone)}` : ''}
          {item.domain_last_visit ? ` Last ${formatTimestamp(item.domain_last_visit, timeZone)}` : ''}
        </p>
      )}
      {item.filePath && <p className="break-all text-xs text-gray-600">{item.filePath}</p>}
    </article>
  );
});

export default HistoryCard;
