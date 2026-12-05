'use client';

import { memo, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import { TableCell, TableRow } from '../../ui/table';
import { formatTimestamp } from '@/lib/time';
import { useHistoryFilters } from '../context/HistoryContext';
import { useDensity } from '../useDensity';
import ActionsMenu from './ActionsMenu';
import { COL_WIDTHS } from './config';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import TypeBadge from './TypeBadge';

const HistoryRow = memo(function HistoryRow({ item }) {
  const { search, regex, timeZone } = useHistoryFilters();
  const { density } = useDensity();
  const [open, setOpen] = useState(false);
  const when = formatTimestamp(item.visitTime, timeZone);
  const pad = density === 'comfortable' ? 'py-2.5' : 'py-1.5';
  const title = item.fileName || item.title || 'Untitled';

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
        className={`border-white/10 bg-transparent font-normal hover:bg-white/[0.035] focus-visible:bg-white/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-gray-400 ${
          open ? 'bg-white/[0.04]' : ''
        }`}
      >
        <TableCell className={`${COL_WIDTHS.actions} px-2 ${pad}`}>
          <ActionsMenu event={item} />
        </TableCell>
        <TableCell
          className={`${COL_WIDTHS.time} px-3 ${pad} whitespace-nowrap text-xs tabular-nums text-gray-400 ${GeistMono.className}`}
        >
          {when}
        </TableCell>
        <TableCell className={`${COL_WIDTHS.type} px-2 ${pad}`}>
          <TypeBadge eventType={item.eventType} />
        </TableCell>
        <TableCell className={`${COL_WIDTHS.url} px-3 ${pad}`}>
          <HighlightedText
            text={item.url}
            query={search}
            regex={regex}
            className={`block truncate text-[13px] text-gray-100 ${GeistMono.className}`}
          />
        </TableCell>
        <TableCell className={`${COL_WIDTHS.title} px-3 ${pad}`}>
          <span className="block truncate text-sm text-gray-400" title={title}>
            <HighlightedText text={title} query={search} regex={regex} />
          </span>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow className="border-white/10 bg-[#141418] hover:bg-[#141418]">
          <TableCell colSpan={5} className="whitespace-normal bg-[#141418] px-4 py-3 align-top">
            <RowDetail item={item} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
});

export default HistoryRow;
