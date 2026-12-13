'use client';

import { RowNotes } from '../../notes';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { useAnnotation } from '@/hooks/useAnnotations';
import { rowTarget, rowTitle } from '@/lib/artifacts';
import { CELL_CHARS, clip } from '@/lib/clip';
import type { HistoryRow } from '@/lib/types';
import { Pin, StickyNote } from 'lucide-react';
import { useRef } from 'react';

// The panel is named Notes. It holds the pin, the tags and the note for one row.
// A native dialog gives Escape, a focus trap and a backdrop for free.
export default function NotesDrawer({
  item,
  className = '',
}: {
  item: HistoryRow;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const annotation = useAnnotation(item);
  const has = Boolean(annotation);
  const Icon = annotation?.pinned ? Pin : StickyNote;
  const open = () => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  };
  const summary = annotation
    ? [
        annotation.pinned ? 'pinned' : '',
        annotation.tags.length
          ? `${annotation.tags.length} ${annotation.tags.length === 1 ? 'tag' : 'tags'}`
          : '',
        annotation.note.trim() ? 'note' : '',
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <span className={`block ${className}`}>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        onClick={open}
        className={`h-11 w-full justify-center px-3 md:h-8 md:w-auto ${
          has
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
        ref={ref}
        aria-label="Notes"
        className="notes-drawer"
        // Closing this dialog must not reach the row detail sheet that contains it.
        onClose={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          if (event.target === ref.current) ref.current?.close();
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-medium text-gray-50">Notes</h2>
          <CloseButton
            label="Close notes"
            onClick={() => ref.current?.close()}
          />
        </div>
        <p
          className="mb-4 truncate text-sm text-gray-400"
          title={rowTitle(item)}
        >
          {clip(rowTitle(item), CELL_CHARS)}
        </p>
        <p className="-mt-3 mb-4 truncate font-mono text-xs text-gray-500">
          {clip(rowTarget(item), CELL_CHARS)}
        </p>
        <RowNotes item={item} bare alwaysNote roomy />
        <p className="mt-4 text-xs text-gray-500">
          Saved in this browser as you type. A badge shows on the row when it
          has notes.
        </p>
      </dialog>
    </span>
  );
}
