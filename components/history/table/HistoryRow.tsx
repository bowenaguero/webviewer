'use client';

import { type KeyboardEvent, memo, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import { TableCell, TableRow } from '../../ui/table';
import { formatTimestamp } from '@/lib/time';
import { rowTarget, rowTitle } from '@/lib/artifacts';
import { showsSearches } from '@/lib/query';
import { searchTermOf } from '@/lib/search-terms';
import { CELL_CHARS, TIP_CHARS, clip } from '@/lib/clip';
import { useIocMatch } from '@/hooks/useIocs';
import { useAnnotation } from '@/hooks/useAnnotations';
import { useHistoryFilters } from '../context/HistoryContext';
import { IocBadge } from '../ioc';
import { TimeFlagBadge } from '../timechecks';
import { NoteBadge } from '../notes';
import { useDensity } from '../useDensity';
import { COL_WIDTHS } from './config';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import TypeBadge from './TypeBadge';
import { leftEdge, useRowProfile } from './profileMark';
import VisitSourceBadge from './VisitSourceBadge';
import ExtensionRiskBadge from './ExtensionRiskBadge';
import type { HistoryRow as HistoryRowData } from '@/lib/types';

const HistoryRow = memo(function HistoryRow({
  item,
  tabbable,
  onRowFocus,
}: {
  item: HistoryRowData;
  tabbable: boolean;
  onRowFocus: () => void;
}) {
  const { search, timeZone, filteredEventTypes } = useHistoryFilters();
  const { density } = useDensity();
  const iocHit = useIocMatch(item);
  const profile = useRowProfile(item);
  const annotation = useAnnotation(item);
  const [open, setOpen] = useState(false);
  const when = formatTimestamp(item.visitTime, timeZone);
  const pad = density === 'comfortable' ? 'py-2.5' : 'py-1.5';
  const title = (showsSearches(search, filteredEventTypes.value) && searchTermOf(item)) || rowTitle(item);
  const target = rowTarget(item);

  const toggle = () => setOpen((value) => !value);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle();
    }
    if (event.key === 'ArrowRight' && !open) {
      event.preventDefault();
      setOpen(true);
    }
    if (event.key === 'ArrowLeft' && open) {
      event.preventDefault();
      setOpen(false);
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
        tabIndex={tabbable ? 0 : -1}
        aria-level={1}
        aria-expanded={open}
        onFocus={onRowFocus}
        onClick={(event) => {
          if ((event.target as Element).closest('button, a, input, [role="menuitem"]')) return;
          toggle();
        }}
        onKeyDown={onKeyDown}
        className={`border-white/10 bg-transparent font-normal hover:bg-white/[0.035] focus-visible:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-200 ${
          open ? 'bg-white/[0.04]' : ''
        }`}
      >
        <TableCell
          style={leftEdge(profile?.color ?? null, Boolean(iocHit))}
          title={profile ? `Profile: ${profile.name}` : undefined}
          className={`${COL_WIDTHS.time} px-3 ${pad} whitespace-nowrap text-xs tabular-nums text-gray-400 ${GeistMono.className}`}
        >
          {when}
        </TableCell>
        <TableCell className={`${COL_WIDTHS.type} px-2 ${pad}`}>
          <TypeBadge eventType={item.eventType} />
        </TableCell>
        <TableCell className={`${COL_WIDTHS.url} px-3 ${pad}`}>
          <div className="flex items-center gap-2">
            <HighlightedText
              text={clip(target, CELL_CHARS)}
              query={search}
              title={clip(target, TIP_CHARS)}
              className={`block min-w-0 flex-1 truncate text-[13px] text-gray-100 ${GeistMono.className}`}
            />
            <ExtensionRiskBadge item={item} />
            <VisitSourceBadge item={item} />
            <TimeFlagBadge flags={item.timeFlags} />
            <NoteBadge annotation={annotation} />
            <IocBadge hit={iocHit} />
          </div>
        </TableCell>
        <TableCell className={`${COL_WIDTHS.title} px-3 ${pad}`}>
          <span className="block truncate text-sm text-gray-400" title={clip(title, TIP_CHARS)}>
            <HighlightedText text={clip(title, CELL_CHARS)} query={search} />
          </span>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow aria-level={2} className="border-white/10 bg-[#141418] hover:bg-[#141418]">
          <TableCell colSpan={4} className="whitespace-normal bg-[#141418] px-4 py-3 align-top">
            <RowDetail item={item} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
});

export default HistoryRow;
