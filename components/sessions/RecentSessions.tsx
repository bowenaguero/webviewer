'use client';

import Link from 'next/link';
import { useSavedSessions } from '@/hooks';
import type { SavedSessionInfo } from '@/lib/saved-sessions';
import SessionList from './SessionList';

// Start-page shortcut: the latest few saved sessions, one click each.
export default function RecentSessions({
  onOpen,
  limit = 3,
}: {
  onOpen: (session: SavedSessionInfo) => void;
  limit?: number;
}) {
  const sessions = useSavedSessions();
  if (!sessions || sessions.length === 0) return null;
  return (
    <section aria-labelledby="recent-sessions" className="w-full max-w-md text-left">
      <div className="flex items-center justify-between px-3">
        <h2 id="recent-sessions" className="text-xs font-medium uppercase tracking-wide text-gray-500">
          Recent sessions
        </h2>
        <Link
          href="/sessions"
          className="rounded-sm py-2 text-xs text-gray-400 underline-offset-2 hover:text-gray-200 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-300"
        >
          {sessions.length > limit ? `All ${sessions.length}` : 'Manage'}
        </Link>
      </div>
      <SessionList sessions={sessions.slice(0, limit)} onOpen={onOpen} label="Recent saved sessions" />
    </section>
  );
}
