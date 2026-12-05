'use client';

import { memo, useMemo } from 'react';
import { GeistMono } from 'geist/font/mono';
import { TableCell, TableRow } from '../../ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../ui/tooltip';
import { capitalizeFirstLetter } from '@/lib/helpers';
import { formatTimestamp } from '@/lib/time';
import EventIcon from '../../event/EventIcon';
import { useHistoryFilters } from '../context/HistoryContext';
import ActionsMenu from './ActionsMenu';
import { COL_WIDTHS } from './config';
import HighlightedText from './HighlightedText';
import { useItemDetails } from '@/hooks';

const HistoryRow = memo(function HistoryRow({ item }) {
  const { search, regex, timeZone, showField } = useHistoryFilters();
  const { hasEventDetails, hasAdditionalFields, hasDetails, detailsText } =
    useItemDetails(item);
  const when = formatTimestamp(item.visitTime, timeZone);

  // Pre-compute formatted dates for tooltip to avoid creating Date objects in render
  const tooltipDates = useMemo(
    () => ({
      firstSeen: item.url_first_visit
        ? new Date(item.url_first_visit).toLocaleDateString()
        : '—',
      lastSeen: item.url_last_visit
        ? new Date(item.url_last_visit).toLocaleDateString()
        : '—',
    }),
    [item.url_first_visit, item.url_last_visit],
  );

  return (
    <TableRow
      className={`bg-transparent border-gray-800 hover:bg-gray-800/50 font-medium ${GeistMono.className}`}
    >
      <TableCell className={`${COL_WIDTHS.actions} px-2 py-1.5`}>
        <ActionsMenu event={item} />
      </TableCell>
      <TableCell
        className={`${COL_WIDTHS.time} text-gray-500 text-sm px-3 py-1.5 whitespace-nowrap tabular-nums`}
      >
        <span className="block">{when}</span>
      </TableCell>
      <TableCell className={`${COL_WIDTHS.type} px-2 py-1.5`}>
        <div className="flex items-center gap-1.5">
          <EventIcon size="sm" eventType={item.eventType} />
          <span className="text-xs text-gray-400 whitespace-nowrap">
            {capitalizeFirstLetter(item.eventType)}
          </span>
        </div>
      </TableCell>
      <TableCell className={`${COL_WIDTHS.url} px-3 py-1.5`}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="block min-w-0 cursor-default">
              <HighlightedText
                text={item.url}
                query={search}
                regex={regex}
                className="block truncate text-sm text-gray-300"
              />
              <span className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {item.domain && item.domain !== 'Unknown' && (
                  <button
                    type="button"
                    className="text-xs text-gray-500 hover:text-gray-200"
                    aria-label={`Show host ${item.domain}`}
                    onClick={() => showField('host', item.domain)}
                  >
                    {item.domain}
                  </button>
                )}
                {item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' && (
                  <button
                    type="button"
                    className="text-xs text-gray-500 hover:text-gray-200"
                    aria-label={`Show apex ${item.apexDomain}`}
                    onClick={() => showField('apex', item.apexDomain)}
                  >
                    {item.apexDomain}
                  </button>
                )}
                {(item.domain_first_visit || item.domain_last_visit) && (
                  <span className="text-[11px] text-gray-600 tabular-nums">
                    {item.domain_first_visit ? `First ${formatTimestamp(item.domain_first_visit, timeZone)}` : ''}
                    {item.domain_last_visit ? ` Last ${formatTimestamp(item.domain_last_visit, timeZone)}` : ''}
                  </span>
                )}
              </span>
              {item.referrer && (
                <button
                  type="button"
                  className="mt-0.5 block max-w-full truncate text-left text-[11px] text-gray-600 hover:text-gray-300"
                  aria-label={`Show referrer ${item.referrer}`}
                  onClick={() => showField('referrer', item.referrer)}
                >
                  Referrer {item.referrer}
                </button>
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xl">
            <div className="space-y-2">
              <p className="break-all text-sm">{item.url}</p>
              {item.referrer && (
                <p className="break-all text-xs text-gray-400">Referrer {item.referrer}</p>
              )}
              {item.filePath && (
                <p className="break-all text-xs text-gray-400">Path {item.filePath}</p>
              )}
              <div className="border-t border-gray-700 pt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                <div>
                  <span className="text-gray-400">URL Visits:</span>{' '}
                  <span>{item.url_count || 0}</span>
                </div>
                <div>
                  <span className="text-gray-400">Domain Visits:</span>{' '}
                  <span>{item.domain_count || 0}</span>
                </div>
                <div>
                  <span className="text-gray-400">First Seen:</span>{' '}
                  <span>{tooltipDates.firstSeen}</span>
                </div>
                <div>
                  <span className="text-gray-400">Domain URLs:</span>{' '}
                  <span>{item.domain_unique_urls || 0}</span>
                </div>
                <div>
                  <span className="text-gray-400">Last Seen:</span>{' '}
                  <span>{tooltipDates.lastSeen}</span>
                </div>
                <div>
                  <span className="text-gray-400">Domain:</span>{' '}
                  <span className="truncate">{item.domain}</span>
                </div>
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TableCell>
      <TableCell className={`${COL_WIDTHS.title} px-3 py-1.5`}>
        <div className="min-w-0">
          {/* Line 1: Title */}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="block min-w-0 cursor-default">
                <HighlightedText
                  text={item.fileName || item.title || 'Untitled'}
                  query={search}
                  regex={regex}
                  className="block truncate text-sm text-gray-400"
                />
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-lg">
              <p className="break-all">{item.title || 'Untitled'}</p>
            </TooltipContent>
          </Tooltip>
          {/* Line 2: Details (if any) */}
          {hasDetails && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className={
                    'text-[10px] text-gray-600 truncate block cursor-default mt-0.5'
                  }
                >
                  {detailsText}
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-lg">
                <div className="space-y-1">
                  {hasEventDetails && item.eventEntity && (
                    <p>
                      <span className="text-gray-400">
                        {item.eventEntityType}:{' '}
                      </span>
                      <span className="break-all">{item.eventEntity}</span>
                    </p>
                  )}
                  {hasAdditionalFields &&
                    Object.entries(item.additionalFields).map(
                      ([key, value]) => (
                        <p key={key}>
                          <span className="text-gray-400">{key}: </span>
                          <span className="break-all">{String(value)}</span>
                        </p>
                      ),
                    )}
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
});

export default HistoryRow;
