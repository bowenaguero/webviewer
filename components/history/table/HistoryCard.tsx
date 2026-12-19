'use client';

import { memo, useRef, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import UrlLine from './detail/UrlLine';
import TypeBadge from './TypeBadge';
import { leftEdge, useRowProfile } from './profileMark';
import VisitSourceBadge from './VisitSourceBadge';
import ExtensionRiskBadge from './ExtensionRiskBadge';
import type { HistoryRow as HistoryRowData } from '@/lib/types';
import { useIocMatch } from '@/hooks/useIocs';
import { useAnnotation } from '@/hooks/useAnnotations';
import { useHistoryFilters } from '../context/HistoryContext';
import { IocBadge } from '../ioc';
import { TimeFlagBadge } from '../timechecks';
import { NoteBadge } from '../notes';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { formatTimestamp } from '@/lib/time';
import { rowTarget, rowTitle } from '@/lib/artifacts';
import { showsSearches } from '@/lib/query';
import { searchTermOf } from '@/lib/search-terms';
import { CELL_CHARS, clip } from '@/lib/clip';

const HistoryCard = memo(function HistoryCard({
  item,
  tabbable,
  onRowFocus,
}: {
  item: HistoryRowData;
  tabbable: boolean;
  onRowFocus: () => void;
}) {
  const { search, timeZone, filteredEventTypes } = useHistoryFilters();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const iocHit = useIocMatch(item);
  const profile = useRowProfile(item);
  const annotation = useAnnotation(item);
  const [open, setOpen] = useState(false);
  useDialogMotion(dialogRef);
  const when = formatTimestamp(item.visitTime, timeZone);
  const title = clip((showsSearches(search, filteredEventTypes.value) && searchTermOf(item)) || rowTitle(item) || '', CELL_CHARS);
  const target = clip(rowTarget(item), CELL_CHARS);

  const openSheet = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    setOpen(true);
    dialog.showModal();
  };

  return (
    <article
      data-history-row
      tabIndex={tabbable ? 0 : -1}
      onFocus={onRowFocus}
      onClick={(event) => {
        if ((event.target as Element).closest('button, a, input, [role="menuitem"]')) return;
        openSheet();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openSheet();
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
      style={leftEdge(profile?.color ?? null, false)}
      className={`cursor-pointer rounded-md border bg-[#121214] p-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200 ${
        iocHit ? 'border-fuchsia-300/45' : 'border-white/10'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TypeBadge eventType={item.eventType} />
          <span className={`truncate text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>{when}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ExtensionRiskBadge item={item} />
            <VisitSourceBadge item={item} />
            <TimeFlagBadge flags={item.timeFlags} />
          <NoteBadge annotation={annotation} />
          <IocBadge hit={iocHit} />
        </div>
      </div>
      <p className="mt-1 truncate text-sm text-gray-100">{title}</p>
      <HighlightedText
        text={target}
        query={search}
        className={`mt-0.5 block truncate text-xs text-gray-300 ${GeistMono.className}`}
      />
      <dialog
        ref={dialogRef}
        aria-label="Row detail"
        className="bottom-sheet"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeDialog(dialogRef.current);
        }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96]" aria-hidden="true" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 pt-2">
            <p className="line-clamp-2 break-words text-sm font-medium leading-snug text-gray-100">{title}</p>
            {item.url && <UrlLine value={item.url} className="mt-1" />}
          </div>
          <CloseButton label="Close row detail" onClick={() => closeDialog(dialogRef.current)} />
        </div>
        {open && <RowDetail item={item} />}
      </dialog>
    </article>
  );
});

export default HistoryCard;
