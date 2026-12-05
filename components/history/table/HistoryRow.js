'use client';

import { memo, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import { TableCell, TableRow } from '../../ui/table';
import { capitalizeFirstLetter } from '@/lib/helpers';
import { formatTimestamp } from '@/lib/time';
import EventIcon from '../../event/EventIcon';
import { useHistoryFilters } from '../context/HistoryContext';
import { useDensity } from '../useDensity';
import ActionsMenu from './ActionsMenu';
import { COL_WIDTHS } from './config';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';

const HistoryRow = memo(function HistoryRow({ item }) {
  const { search, regex, timeZone } = useHistoryFilters();
  const { density } = useDensity();
  const [open, setOpen] = useState(false);
  const when = formatTimestamp(item.visitTime, timeZone);
  const pad = density === 'comfortable' ? 'py-3' : 'py-1';

  const toggle = () => setOpen((value) => !value);

  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveHistoryRow(event.currentTarget, 1);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveHistoryRow(event.currentTarget, -1);
    }
  };

  return (
    <>
      <TableRow
        data-history-row
        tabIndex={0}
        aria-expanded={open}
        onClick={(event) => {
          if (event.target.closest('button, a, input, [role="menuitem"]')) return;
          toggle();
        }}
        onKeyDown={onKeyDown}
        className={`bg-transparent border-gray-800 hover:bg-gray-800/50 focus-visible:bg-gray-800/50 font-medium ${GeistMono.className}`}
      >
        <TableCell className={`${COL_WIDTHS.actions} px-2 ${pad}`}>
          <ActionsMenu event={item} />
        </TableCell>
        <TableCell className={`${COL_WIDTHS.time} px-3 ${pad} whitespace-nowrap text-sm tabular-nums text-gray-500`}>
          {when}
        </TableCell>
        <TableCell className={`${COL_WIDTHS.type} px-2 ${pad}`}>
          <div className="flex items-center gap-1.5">
            <EventIcon size="sm" eventType={item.eventType} />
            <span className="whitespace-nowrap text-xs text-gray-400">
              {capitalizeFirstLetter(item.eventType)}
            </span>
          </div>
        </TableCell>
        <TableCell className={`${COL_WIDTHS.url} px-3 ${pad}`}>
          <HighlightedText
            text={item.url}
            query={search}
            regex={regex}
            className="block truncate text-sm text-gray-300"
          />
        </TableCell>
        <TableCell className={`${COL_WIDTHS.title} px-3 ${pad}`}>
          <HighlightedText
            text={item.fileName || item.title || 'Untitled'}
            query={search}
            regex={regex}
            className="block truncate text-sm text-gray-400"
          />
        </TableCell>
      </TableRow>
      {open && (
        <TableRow className="border-gray-800 hover:bg-transparent">
          <TableCell colSpan={5} className="bg-gray-950 px-4 py-3">
            <RowDetail item={item} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
});

export default HistoryRow;
