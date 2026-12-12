'use client';

import type { SavedSessionInfo } from '@/lib/saved-sessions';
import SessionRow from './SessionRow';

export default function SessionList({
  sessions,
  onOpen,
  manage,
  label,
}: {
  sessions: SavedSessionInfo[];
  onOpen: (session: SavedSessionInfo) => void;
  manage?: Parameters<typeof SessionRow>[0]['manage'];
  label: string;
}) {
  return (
    <ul aria-label={label} className="divide-y divide-white/10">
      {sessions.map((session) => (
        <SessionRow key={session.id} session={session} onOpen={onOpen} manage={manage} />
      ))}
    </ul>
  );
}
