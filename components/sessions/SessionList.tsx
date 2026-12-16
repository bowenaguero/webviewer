'use client';

import type { SavedSessionInfo } from '@/lib/saved-sessions';
import SessionRow from './SessionRow';

type Extra = Pick<Parameters<typeof SessionRow>[0], 'manage' | 'onAdd'>;

export default function SessionList({
  sessions,
  onOpen,
  manage,
  onAdd,
  selection,
  onToggle,
  inView,
  label,
}: {
  sessions: SavedSessionInfo[];
  onOpen: (session: SavedSessionInfo) => void;
  selection?: ReadonlySet<string>;
  onToggle?: (session: SavedSessionInfo) => void;
  inView?: ReadonlySet<string>;
  label: string;
} & Extra) {
  return (
    <ul aria-label={label} className="divide-y divide-white/10">
      {sessions.map((session) => (
        <SessionRow
          key={session.id}
          session={session}
          onOpen={onOpen}
          manage={manage}
          onAdd={onAdd}
          inView={inView?.has(session.id)}
          selected={selection?.has(session.id)}
          onToggle={onToggle}
        />
      ))}
    </ul>
  );
}
