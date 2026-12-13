'use client';

import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import {
  type SavedSessionInfo,
  compactCount,
  savedWhen,
} from '@/lib/saved-sessions';
import { formatFileSize } from '@/lib/upload-summary';
import { Download, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

export function sessionMeta(session: SavedSessionInfo) {
  const parts = [
    session.rows ? `${compactCount(session.rows)} events` : 'Notes only',
    ...(session.notes
      ? [`${session.notes} ${session.notes === 1 ? 'note' : 'notes'}`]
      : []),
    formatFileSize(session.bytes),
  ];
  return parts.join(' · ');
}

interface RowProps {
  session: SavedSessionInfo;
  onOpen: (session: SavedSessionInfo) => void;
  manage?: {
    onRename: (session: SavedSessionInfo, name: string) => void;
    onDelete: (session: SavedSessionInfo) => void;
    onDownload: (session: SavedSessionInfo) => void;
  };
}

const iconButton =
  'size-11 text-gray-300 hover:bg-white/10 hover:text-gray-50 md:size-8';

export default function SessionRow({ session, onOpen, manage }: RowProps) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(session.name);
  const [confirming, setConfirming] = useState(false);

  if (renaming && manage) {
    return (
      <li className="px-3 py-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            manage.onRename(session, name);
            setRenaming(false);
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor={`rename-${session.id}`} className="sr-only">
            Session name
          </label>
          <input
            id={`rename-${session.id}`}
            autoFocus
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setRenaming(false)}
            className="h-11 min-w-0 flex-1 rounded-sm border border-white/25 bg-transparent px-2 text-sm text-gray-100 md:h-8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
          />
          <Button type="submit" size="sm" className="h-11 md:h-8">
            Save
          </Button>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-1 pr-1">
      <button
        type="button"
        onClick={() => onOpen(session)}
        aria-label={`Open ${session.name}`}
        className="group min-h-11 min-w-0 flex-1 rounded-sm px-3 py-2 text-left hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-200"
      >
        <span className="block truncate text-sm font-medium text-gray-100">
          {session.name}
        </span>
        <span className="block truncate text-xs text-gray-400">
          {savedWhen(session.savedAt)} · {sessionMeta(session)}
        </span>
      </button>
      {manage && !confirming && (
        <>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Rename ${session.name}`}
            className={iconButton}
            onClick={() => setRenaming(true)}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <IconTooltip label="Download as a file">
            <Button
              type="button"
              variant="ghost"
              aria-label={`Download ${session.name}`}
              className={iconButton}
              onClick={() => manage.onDownload(session)}
            >
              <Download className="size-4" aria-hidden="true" />
            </Button>
          </IconTooltip>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Delete ${session.name}`}
            className={iconButton}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </>
      )}
      {manage && confirming && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-2 text-red-300 hover:bg-red-500/10 hover:text-red-200 md:h-8"
            onClick={() => manage.onDelete(session)}
          >
            Delete
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11 px-2 text-gray-300 md:h-8"
            onClick={() => setConfirming(false)}
          >
            Keep
          </Button>
        </div>
      )}
    </li>
  );
}
