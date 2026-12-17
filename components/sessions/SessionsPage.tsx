'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, FolderOpen, GitCompare, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useLiveQuery } from 'dexie-react-hooks';
import { Button } from '@/components/ui/button';
import InvestigationDialogs from '@/components/history/toolbar/InvestigationDialogs';
import { useSavedSessions } from '@/hooks/useSavedSessions';
import { downloadBlob } from '@/lib/export';
import {
  type SavedSessionInfo,
  deleteSavedSession,
  getSavedBlob,
  renameSavedSession,
  sessionFileSlug,
  storageRoom,
} from '@/lib/saved-sessions';
import { formatFileSize } from '@/lib/upload-summary';
import { tickedInOrder, useSessionSelection } from '@/hooks/useSessionSelection';
import { compactCount } from '@/lib/saved-sessions';
import { openSavedSession, openSavedSessions } from './openSaved';
import SessionList from './SessionList';

function StorageMeter({ used }: { used: number }) {
  const room = useLiveQuery(storageRoom, [used]);
  if (!room?.known) return <p className="text-sm text-gray-400">{formatFileSize(used)} in saved sessions</p>;
  const percent = Math.min(100, Math.max((used / room.quota) * 100, used ? 1 : 0));
  return (
    <div className="text-sm text-gray-400">
      <p>
        {formatFileSize(used)} in saved sessions · about {formatFileSize(room.free)} free in this browser
      </p>
      <div
        role="progressbar"
        aria-label="Space used by saved sessions"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-700"
      >
        <div className="h-full bg-gray-300" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default function SessionsPage() {
  const sessions = useSavedSessions();
  const { selected, toggle, clear } = useSessionSelection();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (sessions ?? []).filter((session) => !needle || session.name.toLowerCase().includes(needle));
  }, [sessions, query]);
  const comparable = (sessions ?? []).filter((session) => session.rows > 0).length;
  const ticked = tickedInOrder(sessions ?? [], selected);
  const used = (sessions ?? []).reduce((sum, session) => sum + session.bytes, 0);

  const manage = {
    onRename: (session: SavedSessionInfo, name: string) => renameSavedSession(session.id, name),
    onDelete: async (session: SavedSessionInfo) => {
      await deleteSavedSession(session.id);
      toast.success('Session deleted', { description: session.name });
    },
    onDownload: async (session: SavedSessionInfo) => {
      const blob = await getSavedBlob(session.id);
      if (blob) downloadBlob(`${sessionFileSlug(session.name)}.wvi`, blob);
      else toast.error('This session is no longer saved');
    },
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 pb-10">
      <div>
        <Link href="/viewer" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-gray-300 hover:text-gray-50">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-50">Saved sessions</h1>
          {comparable >= 2 && (
            <Button asChild variant="outline" className="h-11 border-white/20 bg-transparent text-gray-100 md:h-9">
              <Link href="/compare">
                <GitCompare className="size-4" aria-hidden="true" />
                Compare
              </Link>
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm text-gray-400">Kept in this browser only. Nothing is uploaded.</p>
      </div>
      <StorageMeter used={used} />
      {sessions && sessions.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input
            aria-label="Search saved sessions"
            placeholder="Search by name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-11 w-full rounded-md border border-white/15 bg-[#1c1c22] pl-9 pr-3 text-sm text-gray-100 placeholder:text-gray-500 md:h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
          />
        </div>
      )}
      {sessions === undefined ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : sessions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
          <p className="text-gray-200">No saved sessions yet</p>
          <p className="mt-1 text-sm text-gray-400">Open a history, then use Sessions → Save this session.</p>
          <Button asChild variant="outline" className="mt-4 h-11 border-white/20 bg-transparent text-gray-100">
            <Link href="/">
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose a history file
            </Link>
          </Button>
        </div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-gray-400">No session matches “{query}”.</p>
      ) : (
        <div className="rounded-lg border border-white/10 bg-[#121214]">
          {sessions.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-sm">
              {ticked.length ? (
                <>
                  <span className="font-medium text-gray-50">{ticked.length} selected</span>
                  <span className="text-gray-400">· {compactCount(ticked.reduce((sum, item) => sum + item.rows, 0))} events</span>
                  <span className="flex-1" />
                  <Button variant="ghost" className="h-11 text-gray-300 md:h-9" onClick={clear}>
                    Clear
                  </Button>
                  {ticked.length === 2 && ticked.every((item) => item.rows > 0) && (
                    <Button asChild variant="outline" className="h-11 border-white/20 bg-transparent text-gray-100 md:h-9">
                      <Link href={`/compare?a=${ticked[0].id}&b=${ticked[1].id}`}>
                        <GitCompare className="size-4" aria-hidden="true" />
                        Compare
                      </Link>
                    </Button>
                  )}
                  {ticked.length > 1 && (
                    <Button
                      className="h-11 md:h-9"
                      onClick={() => {
                        clear();
                        void openSavedSessions(ticked);
                      }}
                    >
                      Open together
                    </Button>
                  )}
                </>
              ) : (
                <span className="text-gray-400">Select a session to open it. Tick two or more to open them together, each as its own profile.</span>
              )}
            </div>
          )}
          <SessionList
            label="Saved sessions"
            sessions={shown}
            onOpen={openSavedSession}
            manage={manage}
            selection={selected}
            onToggle={toggle}
          />
        </div>
      )}
      <InvestigationDialogs />
    </main>
  );
}
