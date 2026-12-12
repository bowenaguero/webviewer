'use client';

import { memo, useRef, useState } from 'react';
import { GeistMono } from 'geist/font/mono';
import HighlightedText from './HighlightedText';
import RowDetail, { moveHistoryRow } from './RowDetail';
import TypeBadge from './TypeBadge';
import type { HistoryRow as HistoryRowData } from '@/lib/types';
import { useIocMatch } from '@/hooks/useIocs';
import { useAnnotation } from '@/hooks/useAnnotations';
import { useHistoryFilters } from '../context/HistoryContext';
import { IocBadge } from '../ioc';
import { NoteBadge } from '../notes';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { formatTimestamp } from '@/lib/time';
import { rowTarget, rowTitle } from '@/lib/artifacts';
import { CELL_CHARS, clip } from '@/lib/clip';
import { urlRegions } from '@/lib/url-regions';
import Moment from './Moment';

const HistoryCard = memo(function HistoryCard({
  item,
  tabbable,
  onRowFocus,
}: {
  item: HistoryRowData;
  tabbable: boolean;
  onRowFocus: () => void;
}) {
  const { search, timeZone } = useHistoryFilters();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const iocHit = useIocMatch(item);
  const annotation = useAnnotation(item);
  const [open, setOpen] = useState(false);
  useDialogMotion(dialogRef);
  const when = formatTimestamp(item.visitTime, timeZone);
  const title = clip(rowTitle(item), CELL_CHARS);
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
      className={`cursor-pointer rounded-md border bg-panel p-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-hi ${
        iocHit ? 'border-fuchsia-300/45' : 'border-white/10 active:bg-brand/[0.08]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TypeBadge eventType={item.eventType} />
          <span className={`truncate text-xs tabular-nums ${GeistMono.className}`}>
            <Moment value={when} />
          </span>
        </div>
        <NoteBadge annotation={annotation} />
        <IocBadge hit={iocHit} />
      </div>
      <p className="mt-1 truncate text-sm text-gray-100">{title}</p>
      <HighlightedText
        text={target}
        regions={urlRegions(target)}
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
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-500" aria-hidden="true" />
        <div className="mb-1 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-medium text-gray-100">{title}</p>
          <CloseButton label="Close row detail" onClick={() => closeDialog(dialogRef.current)} />
        </div>
        {open && <RowDetail item={item} />}
      </dialog>
    </article>
  );
});

export default HistoryCard;
