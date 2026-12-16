import { useCallback, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '@/lib/db';
import type { SavedSessionInfo } from '@/lib/saved-sessions';

// The ticked sessions in the order they were ticked, which is the order of their profile colors.
export function tickedInOrder(sessions: SavedSessionInfo[], selected: ReadonlySet<string>) {
  const byId = new Map(sessions.map((session) => [session.id, session]));
  return [...selected].flatMap((id) => byId.get(id) ?? []);
}

// Which saved sessions are ticked, to open together.
export function useSessionSelection() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((session: SavedSessionInfo) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(session.id)) next.add(session.id);
      return next;
    });
  }, []);
  const clear = useCallback(() => setSelected(new Set()), []);
  return { selected, toggle, clear };
}

// The saved sessions that are open now, as profiles of the loaded history.
export function useSessionsInView(): ReadonlySet<string> {
  return (
    useLiveQuery(async () => {
      const summary = await db.summary.get('current');
      return new Set((summary?.profiles ?? []).flatMap((profile) => (profile.sessionId && !profile.removed ? [profile.sessionId] : [])));
    }) ?? new Set<string>()
  );
}
