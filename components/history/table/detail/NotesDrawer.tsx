'use client';

import { RowNotes } from '../../notes';
import { useDrawer } from './useDrawer';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { useAnnotation } from '@/hooks/useAnnotations';
import { rowTarget, rowTitle } from '@/lib/artifacts';
import { CELL_CHARS, clip } from '@/lib/clip';
import type { HistoryRow } from '@/lib/types';
import { Pin, StickyNote } from 'lucide-react';

function summaryOf(annotation: ReturnType<typeof useAnnotation>) {
  if (!annotation) return '';
  const tags = annotation.tags.length;
  return [
    annotation.pinned ? 'pinned' : '',
    tags ? `${tags} ${tags === 1 ? 'tag' : 'tags'}` : '',
    annotation.note.trim() ? 'note' : '',
  ]
    .filter(Boolean)
    .join(', ');
}

// The panel is named Notes. It holds the pin, the tags and the note for one row.
export default function NotesDrawer({
  item,
  className = '',
}: {
  item: HistoryRow;
  className?: string;
}) {
  const { open, close, props } = useDrawer();
  const annotation = useAnnotation(item);
  const Icon = annotation?.pinned ? Pin : StickyNote;
  const summary = summaryOf(annotation);

  return (
    <span className={`block ${className}`}>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => open('textarea')}
        className={`h-11 w-full justify-center px-3 md:h-8 md:w-auto md:border-transparent! md:bg-transparent! md:shadow-none ${
          annotation
            ? 'border-amber-300/50 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15'
            : 'border-white/20 bg-transparent text-gray-100 hover:bg-white/10'
        }`}
      >
        <Icon className="size-4" aria-hidden="true" />
        Notes
        {summary && (
          <span className="hidden text-xs font-normal opacity-80 md:inline">
            {summary}
          </span>
        )}
      </Button>
      <dialog
        aria-label="Notes"
        className="notes-drawer notes-panel"
        {...props}
      >
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96] md:hidden"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-medium text-gray-50">Notes</h2>
          <CloseButton label="Close notes" onClick={close} />
        </div>
        <div className="mb-5 mt-1 min-w-0">
          <p className="truncate text-sm text-gray-300" title={rowTitle(item)}>
            {clip(rowTitle(item), CELL_CHARS)}
          </p>
          <p className="truncate font-mono text-xs text-gray-500">
            {clip(rowTarget(item), CELL_CHARS)}
          </p>
        </div>
        <RowNotes item={item} bare alwaysNote roomy />
        <p className="mt-3 text-xs text-gray-500">
          Saved in this browser as you type.
        </p>
      </dialog>
    </span>
  );
}
