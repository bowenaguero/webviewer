'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { listSavedSessions } from '@/lib/saved-sessions';

// Undefined until the first read, then the newest sessions first.
export function useSavedSessions() {
  return useLiveQuery(listSavedSessions);
}
