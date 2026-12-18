'use client';

import { useRef, useState } from 'react';
import { useDismiss } from '@/hooks/useDismiss';
import Link from 'next/link';
import { Archive, FolderOpen, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSavedSessions } from '@/hooks/useSavedSessions';
import { tickedInOrder, useSessionSelection, useSessionsInView } from '@/hooks/useSessionSelection';
import { requestOpenInvestigation, requestSaveInvestigation } from '@/components/history/toolbar/InvestigationDialogs';
import { openSavedSession, openSavedSessions } from './openSaved';
import SessionList from './SessionList';

const RECENTS = 5;

export default function SessionsMenu() {
  const sessions = useSavedSessions();
  const { selected, toggle, clear } = useSessionSelection();
  const inView = useSessionsInView();
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  const fileInput = useRef<HTMLInputElement>(null);

  const recents = (sessions ?? []).slice(0, RECENTS);
  const total = sessions?.length ?? 0;
  const ticked = tickedInOrder(sessions ?? [], selected);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="saved-sessions-menu"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm text-[#d4d4d8] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] md:h-9"
      >
        <Archive className="size-4" aria-hidden="true" />
        <span className="max-sm:sr-only">Sessions</span>
      </button>
      {open && (
        <div
          id="saved-sessions-menu"
          className="absolute right-0 top-full z-40 mt-1 w-[min(22rem,calc(100vw-1.5rem))] max-sm:fixed max-sm:inset-x-3 max-sm:top-auto max-sm:w-auto rounded-md border border-white/15 bg-[#16161a] p-1 shadow-xl"
        >
          <p className="px-3 pb-1 pt-2 text-xs font-medium text-gray-400">
            Recent sessions{recents.length > 1 ? ' · tick two or more to open together' : ''}
          </p>
          {recents.length ? (
            <SessionList
              label="Recent sessions"
              sessions={recents}
              selection={selected}
              onToggle={toggle}
              inView={inView}
              onAdd={(session) => {
                setOpen(false);
                void openSavedSessions([session], true);
              }}
              onOpen={(session) => {
                setOpen(false);
                void openSavedSession(session);
              }}
            />
          ) : (
            <p className="px-3 pb-3 text-sm text-gray-400">
              {sessions ? 'Nothing saved yet. Save this session to come back to it in one click.' : 'Loading…'}
            </p>
          )}
          {ticked.length > 1 && (
            <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/10 p-2">
              <span className="text-sm text-gray-300">{ticked.length} selected</span>
              <Button
                className="h-11 md:h-9"
                onClick={() => {
                  setOpen(false);
                  clear();
                  void openSavedSessions(ticked);
                }}
              >
                Open {ticked.length} together
              </Button>
            </div>
          )}
          <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/10 p-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                requestSaveInvestigation();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-gray-100 hover:bg-white/10 md:min-h-9"
            >
              <Plus className="size-4" aria-hidden="true" />
              Save this session
            </button>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-gray-100 hover:bg-white/10 md:min-h-9"
            >
              <FolderOpen className="size-4" aria-hidden="true" />
              Open a file
            </button>
            {total > 0 && (
              <Link
                href="/sessions"
                className="inline-flex min-h-11 items-center rounded-sm px-2 text-sm text-gray-300 underline underline-offset-2 hover:text-gray-50 md:min-h-9"
              >
                {total > RECENTS ? `All ${total}` : 'Manage'}
              </Link>
            )}
          </div>
        </div>
      )}
      <input
        ref={fileInput}
        type="file"
        accept=".wvi,.json,application/json,application/gzip"
        aria-label="Open investigation file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          setOpen(false);
          if (file) requestOpenInvestigation(file);
        }}
      />
    </div>
  );
}
